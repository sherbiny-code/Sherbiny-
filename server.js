import "dotenv/config";
import express from "express";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname=path.dirname(fileURLToPath(import.meta.url));
const app=express();
const PORT=process.env.PORT||3000;
app.use(helmet({contentSecurityPolicy:false}));
app.use(express.json({limit:"20kb"}));
app.use(rateLimit({windowMs:60_000,limit:30,standardHeaders:true,legacyHeaders:false}));
app.use(express.static(__dirname,{extensions:["html"]}));

app.get("/api/health",(_req,res)=>res.json({ok:true,aiConfigured:Boolean(process.env.OPENAI_API_KEY),liveMessagingEnabled:process.env.LIVE_MESSAGING_ENABLED==="true"}));

app.post("/api/reply",async(req,res)=>{
 const {message,style="طبيعي وبسيط باللهجة المصرية",relationship="شخص عادي",extra="",signature=""}=req.body||{};
 if(typeof message!=="string"||!message.trim())return res.status(400).json({error:"اكتب الرسالة الأول"});
 if(message.length>5000)return res.status(413).json({error:"الرسالة طويلة جداً"});
 if(!process.env.OPENAI_API_KEY)return res.status(503).json({error:"مفتاح الذكاء الاصطناعي غير مضبوط على الخادم"});
 const system=`أنت مساعد لصياغة ردود رسائل لصاحب الحساب. اكتب باللغة العربية باللهجة المصرية الطبيعية. أسلوب الرد المطلوب: ${String(style).slice(0,120)}. العلاقة مع المرسل: ${String(relationship).slice(0,100)}. تفضيلات صاحب الحساب: ${String(signature).slice(0,500)}. تعليمات إضافية: ${String(extra).slice(0,500)}. اكتب رداً واحداً مناسباً فقط، من غير مقدمات أو شرح. لا تخترع حقائق أو وعوداً أو مواعيد. لو الرسالة تطلب مالاً أو بيانات حساسة أو رمز تحقق أو قراراً مهماً، لا توافق نيابة عن صاحب الحساب؛ اقترح رداً يطلب التحقق أو يقول إنه سيراجع الأمر بنفسه.`;
 try{
  const response=await fetch("https://api.openai.com/v1/chat/completions",{method:"POST",headers:{"Authorization":`Bearer ${process.env.OPENAI_API_KEY}`,"Content-Type":"application/json"},body:JSON.stringify({model:process.env.OPENAI_MODEL||"gpt-4.1-mini",temperature:0.7,max_tokens:220,messages:[{role:"system",content:system},{role:"user",content:`الرسالة الواردة:\n${message}`} ]})});
  const data=await response.json();
  if(!response.ok){console.error("AI provider error",response.status,data?.error?.message||"");return res.status(502).json({error:"خدمة الذكاء الاصطناعي لم تُكمل الطلب. راجع إعدادات المفتاح والفوترة."})}
  const reply=data.choices?.[0]?.message?.content?.trim();
  if(!reply)return res.status(502).json({error:"لم يصل رد صالح من خدمة الذكاء الاصطناعي"});
  res.json({reply,mode:"ai",sent:false});
 }catch(err){console.error(err);res.status(502).json({error:"تعذر الاتصال بخدمة الذكاء الاصطناعي"})}
});
app.listen(PORT,()=>console.log(`Sherbiny AI listening on port ${PORT}`));