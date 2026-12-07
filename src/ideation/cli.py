import argparse
import json
import os
from pathlib import Path
import subprocess
import sys

from pydantic import ValidationError
from .ai import OpenAIPlanner, FakePlanner, prepare_images
from .contracts import DesignIR, PlanResponse
from .geometry import GeometryEngine, ComputeAdapter
from .pipeline import publish, save_json
from .errors import StudioError


def parser():
    p = argparse.ArgumentParser(description="IDEATION STUDIO Phase 00 CAD CLI")
    p.add_argument("--worker", action="store_true", help=argparse.SUPPRESS)
    sub = p.add_subparsers(dest="command", required=True)
    s = sub.add_parser("schema")
    s.add_argument("--output", default="packages/contracts")
    g = sub.add_parser("generate")
    source = g.add_mutually_exclusive_group(required=True)
    source.add_argument("--ir", type=Path)
    source.add_argument("--prompt")
    source.add_argument("--fake-plan", type=Path)
    g.add_argument("--image", action="append", default=[], type=Path)
    g.add_argument("--backend", choices=["local", "compute"], default=os.getenv("GEOMETRY_BACKEND", "local"))
    g.add_argument("--scale", type=float, default=1)
    g.add_argument("--output", type=Path, default=Path("output"))
    return p


def run(args):
    if args.command == "schema":
        target = Path(args.output)
        target.mkdir(parents=True, exist_ok=True)
        save_json(target / "design-ir.schema.json", DesignIR.model_json_schema())
        save_json(target / "plan-response.schema.json", PlanResponse.model_json_schema())
        print(json.dumps({"status": "SCHEMA_WRITTEN"}))
        return 0
    images, sources = prepare_images(args.image)
    provenance = {"provider": "explicit_ir", "is_ai_generated": False}
    if args.ir:
        if args.image:
            raise StudioError("INVALID_INPUT", "Sketches require --prompt or --fake-plan")
        raw = args.ir.read_bytes()
        if len(raw) > 1000000:
            raise StudioError("INVALID_INPUT", "IR exceeds size limit")
        ir = DesignIR.model_validate_json(raw)
        sources.append((".json", raw))
    else:
        planner = FakePlanner(json.loads(args.fake_plan.read_text(encoding="utf-8"))) if args.fake_plan else OpenAIPlanner()
        capabilities = "box, planar_profile, capped extrude, transform"
        if args.backend == "compute":
            capabilities += ", cylinder, sphere, boolean_union, boolean_difference, boolean_intersection, loft"
        response, provenance = planner.plan(args.prompt or "", images, capabilities)
        if response.status != "plan":
            print(response.model_dump_json())
            return 2
        ir = response.plan
        provenance["summary"] = response.summary
        if args.prompt:
            sources.append((".txt", args.prompt.encode("utf-8")))
    engine = GeometryEngine(ComputeAdapter() if args.backend == "compute" else None)
    result = publish(ir, args.output, engine, args.scale, provenance, sources)
    print(json.dumps({"status": "CAD_VALIDATED", "version_path": str(result), "provider": provenance["provider"], "rhino_manual_edit": "NOT_VERIFIED"}))
    return 0


def main(argv=None):
    arguments = sys.argv[1:] if argv is None else argv
    args = parser().parse_args(arguments)
    try:
        if not args.worker:
            # Bounds the complete AI + geometry job in a separate process.
            result = subprocess.run([sys.executable, "-m", "ideation.cli", "--worker"] + arguments,
                                    timeout=float(os.getenv("MAX_JOB_SECONDS", "120")))
            return result.returncode
        return run(args)
    except subprocess.TimeoutExpired:
        print(json.dumps({"status": "FAILED", "error_code": "JOB_TIMEOUT", "message": "Job timed out. Previous versions remain unchanged; pending folders are unpublished."}), file=sys.stderr)
    except StudioError as exc:
        print(json.dumps({"status": "BLOCKED" if exc.code.startswith("BLOCKED") else "FAILED", "error_code": exc.code, "message": str(exc)}), file=sys.stderr)
    except (ValidationError, ValueError, OSError, RuntimeError, TypeError):
        print(json.dumps({"status": "FAILED", "error_code": "INVALID_INPUT_OR_OUTPUT", "message": "Input validation or artifact operation failed; no replacement model generated."}), file=sys.stderr)
    return 1


if __name__ == "__main__":
    sys.exit(main())
