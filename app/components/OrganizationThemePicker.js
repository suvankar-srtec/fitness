'use client';
import {useEffect,useId,useState} from 'react';
import {organizationThemeOptions,companyTheme} from '../../lib/organization-theme-options.mjs';
import {organizationTheme} from '../../lib/organization-theme.mjs';
import styles from './OrganizationThemePicker.module.css';
function MiniDashboard({logo,companyName,theme,large=false}){return <div className={styles.miniature+(large?' '+styles.large:'')} style={theme} data-design={theme['--brand-design']}><aside><img src={logo} alt=""/><i/><i/><i/></aside><div className={styles.sampleMain}><div className={styles.sampleTitle}>{companyName||'Your company'}</div><div className={styles.sampleStats}>{['Members','Active','Revenue'].map((label,i)=><div key={label}><span>{label}</span><strong>{['128','112','24,500'][i]}</strong></div>)}</div><div className={styles.sampleChart}><span>Overview</span><div>{[35,60,45,80,70,95].map((height,i)=><i key={i} style={{height:height+'%'}}/>)}</div></div><div className={styles.sampleRow}><span>Memberships</span><b>Active</b></div></div></div>;}
function openPreview(option,logo,companyName){
 const id=crypto.randomUUID(),key='company-theme-preview:'+id;
 try{for(const old of Object.keys(localStorage)){if(old.startsWith('company-theme-preview:')){try{if(Date.now()-JSON.parse(localStorage.getItem(old)).createdAt>3600000)localStorage.removeItem(old);}catch{localStorage.removeItem(old);}}}
 localStorage.setItem(key,JSON.stringify({theme:option.tokens,name:companyName||'Your company',logo,createdAt:Date.now()}));
 window.open('/theme-preview#'+id,'_blank','noopener,noreferrer');
 }catch{throw Error('Unable to open preview. Please allow browser storage and try again.');}
}
export default function OrganizationThemePicker({logo,value='neumorphism',onChange,companyName='',disabled=false}){
 const [pixels,setPixels]=useState(null),[error,setError]=useState(''),group=useId();
 useEffect(()=>{let active=true;setPixels(null);setError('');if(!logo)return;const image=new Image();image.crossOrigin='anonymous';image.onload=()=>{if(!active)return;try{const canvas=document.createElement('canvas');canvas.width=64;canvas.height=64;const context=canvas.getContext('2d',{willReadFrequently:true});if(!context)throw Error();context.drawImage(image,0,0,64,64);setPixels(context.getImageData(0,0,64,64).data);}catch{setError('Unable to preview this logo. Try another image.');}};image.onerror=()=>{if(active)setError('Unable to preview this logo. Try another image.');};image.src=logo;return()=>{active=false;image.onload=null;image.onerror=null;};},[logo]);
 if(!logo)return <section className={styles.empty}><h3>Company theme</h3><p>Upload the organization logo in Admin Creation to see matching themes.</p></section>;
 if(!pixels)return <p role="status">{error||'Preparing themes from your logo...'}</p>;
 const options=organizationThemeOptions.map(option=>({...option,tokens:organizationTheme(pixels,option.id)}));
 return <section className={styles.picker} aria-label="Company theme"><div className={styles.intro}><h3>Choose a company theme</h3></div><div className={styles.grid} role="radiogroup" aria-label="Available company themes">{options.map(option=><article className={styles.option} key={option.id} style={option.tokens} data-selected={companyTheme({theme:value})===option.id}><label className={styles.choice}><input type="radio" name={group} value={option.id} checked={companyTheme({theme:value})===option.id} disabled={disabled} onChange={()=>onChange(option.id)}/><span>{option.name}</span><MiniDashboard logo={logo} companyName={companyName} theme={option.tokens}/></label><div className={styles.description}><button type="button" className="secondary" aria-label={'Preview '+option.name} onClick={()=>{try{openPreview(option,logo,companyName);}catch(e){setError(e.message);}}}>Preview</button></div></article>)}</div>{error&&<p role="alert">{error}</p>}</section>;
}
