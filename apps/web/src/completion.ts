let audio:AudioContext|undefined;
export function enableCompletionSound(){
 try{audio??=new AudioContext();void audio.resume().catch(()=>{});}catch{}
}
export function playCompletion(){
 try{navigator.vibrate?.([80,60,100]);}catch{}
 if(audio?.state!=='running')return;
 try{const tone=audio.createOscillator(),volume=audio.createGain(),now=audio.currentTime;
 tone.frequency.setValueAtTime(660,now);tone.frequency.setValueAtTime(880,now+.12);
 volume.gain.setValueAtTime(.0001,now);volume.gain.exponentialRampToValueAtTime(.06,now+.02);volume.gain.exponentialRampToValueAtTime(.0001,now+.34);
 tone.connect(volume);volume.connect(audio.destination);tone.start(now);tone.stop(now+.35);tone.onended=()=>{tone.disconnect();volume.disconnect();};}catch{}
}
