export interface EmailEnv { RESEND_API_KEY?: string; EMAIL_FROM?: string; }
const esc=(s:string)=>s.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]!));
export async function sendPasswordResetEmail(env:EmailEnv,{to,name,url}:{to:string;name?:string|null;url:string},fetchFn:typeof fetch=fetch){
 if(!env.RESEND_API_KEY) throw new Error("RESEND_API_KEY is not configured");
 const first=(name||"").trim().split(/\s+/)[0];
 const greeting=first?`Hi ${esc(first)},`:"Hi,";
 const res=await fetchFn("https://api.resend.com/emails",{method:"POST",headers:{Authorization:`Bearer ${env.RESEND_API_KEY}`,"Content-Type":"application/json"},body:JSON.stringify({
  from:env.EMAIL_FROM||"AfterJob <support@useafterjob.app>",to:[to],reply_to:"support@useafterjob.app",
  subject:"Reset your AfterJob password",
  text:`${first?`Hi ${first},`:"Hi,"}\n\nUse this link to reset your AfterJob password. It expires in 1 hour and can be used once:\n\n${url}\n\nIf you did not request this, ignore this email — your password stays unchanged.\n\nAfterJob · FreshBread Publishing`,
  html:`<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#18181b"><h1 style="font-size:24px">Reset your AfterJob password</h1><p>${greeting}</p><p>Use the button below to choose a new password. The link expires in 1 hour and can be used once.</p><p><a href="${esc(url)}" style="display:inline-block;background:#18181b;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:bold">Reset password</a></p><p style="color:#52525b;font-size:14px">If you did not request this, ignore this email — your password stays unchanged.</p><p style="color:#71717a;font-size:13px">AfterJob · FreshBread Publishing</p></div>`
 })});
 if(!res.ok) throw new Error(`Resend email failed (${res.status})`);
 return res.json().catch(()=>({}));
}
