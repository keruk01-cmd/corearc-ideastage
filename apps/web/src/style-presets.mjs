// Form direction only: no textures, 2D image generation, or unsupported geometry.
export const stylePresets=[
 {id:'default',name:'기본',direction:''},
 {id:'minimal',name:'미니멀',direction:'Restrained simple volumes, clear proportions, few elements.'},
 {id:'organic',name:'유기적',direction:'Soft continuous silhouettes using supported spheres, lofts and lathe forms.'},
 {id:'brutalist',name:'브루탈리즘',direction:'Bold heavy masses, deep offsets and strong geometric rhythm; monochrome without textures.'},
 {id:'parametric',name:'파라메트릭',direction:'Repeated stepped or rotated elements with a coherent rhythm within the object budget.'},
];
export function stylePreset(id='default'){
 const preset=stylePresets.find(p=>p.id===id);if(!preset)throw Error('style');return preset;
}
