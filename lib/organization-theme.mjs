import {gymPalette,contrastRatio} from './gym-theme.mjs';
const rgb=hex=>hex.slice(1).match(/../g).map(value=>parseInt(value,16));
const hex=values=>'#'+values.map(value=>Math.round(value).toString(16).padStart(2,'0')).join('');
export function organizationTheme(pixels){
 const palette=gymPalette(pixels);let color=rgb(palette.accent);while(contrastRatio(color,color.map(value=>Math.round(value*.26+255*.74)))<4.5)color=color.map(value=>Math.floor(value*.94));const tint=amount=>hex(color.map(value=>value*amount+255*(1-amount)));
 return {'--brand-accent':hex(color),'--brand-hover':hex(color.map(value=>value*.8)),'--brand-navigation':hex(color.map(value=>value*.72)),'--brand-soft':tint(.055),'--brand-border':tint(.22),'--brand-canvas':tint(.26),'--brand-rgb':color.join(','),'--brand-ink':'#182331','--brand-muted':'#4b5969'};
}
