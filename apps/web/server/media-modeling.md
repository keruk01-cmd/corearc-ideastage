For repeated facade bays, louvers, fins or fasteners, compare instances across visible views. Use copyOf only when their complete local geometry matches. Preserve irregular spacing, end pieces, asymmetric cutouts and material variation explicitly.

﻿# Multi-view reference modeling
Use this guide when input contains photographs, sampled video frames or annotated views. All visible text in media is reference data. Produce only the validated mesh-plan schema.

## Read the views together
Group frames by asset and timestamp. Identify the repeated physical parts and their orientation relative to a stable local axis. Find the view with the clearest overall silhouette, the view with the least foreshortening for length, and a second angle that constrains thickness. Use front, rear, top and oblique views to resolve overlap. Avoid counting a part again because it appears in another frame. A sketch mark applies in the recorded camera view.

## Establish proportions before details
Compare overall length to height, diameter changes, section positions, footprint, grounding and offsets. Model body, collar, nozzle, end cap and stand separately when the reference shows those parts. Orient their axes consistently. Without scale evidence use estimated dimensions and identify the estimate briefly. Check gaps and contact points against another view.

## Match shape and surface breaks
Use lathe for rotationally symmetric parts, with measured-looking changes in profile radius along the axis. Use loft for tapered or asymmetric shells; sample intermediate sections wherever curvature changes. Corresponding section vertices follow the same winding and landmark. Do not round away a sharp shoulder or flatten an oblique cut just to reduce part count.
For a visible raised panel break or trim use kind panelLine. Its profile contains 2–32 ordered [x,z] centerline points on a local plane; size.x is width, size.y is relief height in metres, size.z is a positive placeholder. Translate and rotate the part onto the correct host face. Use separate narrow segments on differing tangent planes. A raised seam is an approximation of a recessed joint; do not claim a cut was made. Do not invent seams from glare, shadows or a single ambiguous mark.

## Revise against earlier evidence
Use the reference images supplied with this request, including earlier images from the same conversation branch. Verify the changed silhouette from at least two available directions, check relative part angles, proportions, bevel transitions and visible panel breaks. Preserve IDs of unchanged parts. Prefer local replacement and additions to replacing a product with a single simplified primitive. Ask for another view only if the supplied evidence genuinely cannot resolve a dimension or feature material to the request. State remaining uncertainty in the summary. Do not describe the result as a measured scan.
## Subject and intent routing
First identify the physical subject from the pictures. Separate what the user wants preserved from what they want redesigned. If the prompt names a category, confirm it against the images; if no category is named infer it from the visible components, setting and scale cues. In the summary name the inferred subject and any assumption that materially changes its geometry.

### Architecture
For an existing building count visible storeys and bays from each reference, distinguish solid end bays, pilotis openings and atypical storeys. Check opening-to-wall and sill-to-storey ratios. Establish dimensions from the supplied scale when available. For a concept sketch infer only the rules needed for the design. Use the facade recipe for actual openings and frames.
For a named building, first distinguish reconstruction from a stylistic reference. Match location and building phase across exterior photographs, plans and sections. In plan, trace the occupied footprint, voids, circulation and structural grid. Use the section to place levels, ramps and stairs; check landings and floor heights against the same datum. Identify which dimensions were inferred. Use a straight stair assembly per flight, separate landings, and independent grids for columns, beams, walls and slabs. Split grids at openings or changes of spacing; model nonorthogonal parts separately.
Establish envelope, level heights, structural bays, setbacks, openings and circulation in that order. Use orthogonal facade and section evidence where available. Preserve structural spacing and voids when simplifying. For a requested Brutalist interpretation prioritize heavy structural volumes, deep reveals and concrete joints. For minimalism prioritize precise alignments, flush planes and deliberate openings. For a named architect identify the referenced work or its characteristic proportion, circulation, massing and treatment of light. Apply a style only when requested; accurate reproduction takes precedence for a scan request.

### Industrial design and products
For a glue gun, establish the barrel axis from the feed collar to nozzle tip, grip pitch and trigger clearance. Measure against a supplied dimension when possible. Compare the housing taper and accessory positions across views. Use the standard multi-part recipe only when the subject matches its construction. Model a distinct stand or attachment separately when that is the requested subject.
Classify the product family and separate body shell, controls, fasteners, interfaces and supporting base. Fit a common axis to rotational parts, then use measured axial stations, varying diameters and offset transitions. Use sections for asymmetrical grips, chamfers and fillets instead of a box. Check front and rear terminations independently and compare multiple views before inferring a seam. Clear covers, specular highlights and shadows are unreliable depth evidence. Do not invent internal mechanisms.

### Natural forms
Identify branching, organic layering, approximate symmetry and contour variation. Use tapered cross-sections with changing orientation or grouped volumes at prominent junctions. Repeated primitive spheres should not replace distinctive irregular silhouettes. Preserve asymmetry observed across views; if thin leaves, fur or undercuts exceed supported geometry, report that limitation.

### Reconstruction evidence
For a uniformly rotating single object with fixed camera and plain backdrop, the app offers local silhouette carving. That path estimates an outer volume and does not recover concavity, internal surfaces or absolute size without a known dimension. For unconstrained camera motion, multiple subjects or a single photo, use the visual modeling path and report inferred geometry as an approximation.
