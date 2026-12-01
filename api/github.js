const crypto = require("crypto");
const OWNER_REPO = "ilo966/Neonmind-new";
const ALLOWED_ORIGINS = new Set(["https://ilo966.github.io","https://neonmindnewai.vercel.app"]);
function safeEqual(a,b) {
  if(typeof a!=="string"||typeof b!=="string") return false;
  const x=Buffer.from(a), y=Buffer.from(b);
  return x.length===y.length && crypto.timingSafeEqual(x,y);
}
module.exports = async function handler(req,res) {
  res.setHeader("Cache-Control","no-store");
  const origin=req.headers.origin;
  if(origin && ALLOWED_ORIGINS.has(origin)){res.setHeader("Access-Control-Allow-Origin",origin);res.setHeader("Vary","Origin");}
  res.setHeader("Access-Control-Allow-Methods","GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers","Content-Type, X-Neonmind-Owner-Key");
  if(req.method==="OPTIONS") return res.status(204).end();
  if(req.method!=="GET"){res.setHeader("Allow","GET, OPTIONS");return res.status(405).json({error:"Method not allowed"});}
  if(!safeEqual(req.headers["x-neonmind-owner-key"],process.env.NEONMIND_OWNER_KEY)) return res.status(401).json({error:"Owner access required."});
  const token=process.env.GITHUB_TOKEN;
  if(!token) return res.status(503).json({error:"GitHub server configuration is missing."});
  if(String(req.query.repo||OWNER_REPO).toLowerCase()!==OWNER_REPO.toLowerCase()) return res.status(403).json({error:"This connection is restricted to the configured owner repository."});
  const action=String(req.query.action||"repo");
  if(!["repo","readme"].includes(action)) return res.status(400).json({error:"Unsupported GitHub action."});
  try {
    const upstream=await fetch("https://api.github.com/repos/"+OWNER_REPO+(action==="readme"?"/readme":""),{headers:{"Accept":"application/vnd.github+json","Authorization":"Bearer "+token,"X-GitHub-Api-Version":"2022-11-28","User-Agent":"Neonmind-AI"}});
    const data=await upstream.json().catch(()=>({}));
    if(!upstream.ok) return res.status(upstream.status===404?404:upstream.status===403?403:502).json({error:upstream.status===404?"Repository or README not found. Check PAT repository access.":"GitHub could not complete the request."});
    if(action==="repo") return res.status(200).json({full_name:data.full_name,html_url:data.html_url,default_branch:data.default_branch,description:data.description||"",private:Boolean(data.private),ownerOnly:true});
    if(data.encoding!=="base64"||typeof data.content!=="string") return res.status(200).json({content:""});
    return res.status(200).json({full_name:data.full_name,content:Buffer.from(data.content.replace(/\\s/g,""),"base64").toString("utf8").slice(0,9000)});
  } catch(error){console.error("Owner GitHub function error:",error);return res.status(500).json({error:"Unexpected GitHub server error."});}
};