'use client';
export default function DeliveryChoice({value,onChange,disabled=false}){return <label className="delivery-choice">Send via<select name="deliveryChannel" value={value} disabled={disabled} onChange={e=>onChange(e.target.value)}><option value="whatsapp">WhatsApp</option><option value="email">Email</option><option value="both">WhatsApp &amp; Email</option></select></label>;}
