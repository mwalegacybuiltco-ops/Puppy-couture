import { db } from "./firebase.js";
import { doc, getDoc, setDoc, addDoc, collection, getDocs, query, where, limit, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";

export async function seedIfEmpty(){
  if (!db) return;
  const snap = await getDocs(query(collection(db,"products"), limit(1)));
  if (!snap.empty) return;

  const starter = [
    { id:"hoodie", name:"Velvet Logo Hoodie", price:49.00, category:"Outerwear & Shoes", emoji:"👕", image:"assets/products/hoodie.jpg", squareUrl:"", storeUrl:"", active:true,
      description:"Premium hoodie ready for your logo. Cozy, photo-ready, giftable. Great for winter drops." },
    { id:"bandana", name:"Signature Bandana", price:18.00, category:"Custom Apparel", emoji:"🧣", image:"assets/products/bandana.jpg", squareUrl:"", storeUrl:"", active:true,
      description:"Low-cost bestseller. Perfect for bundles, seasonal prints, and quick upsells." },
    { id:"set", name:"Collar + Leash Set", price:39.00, category:"Leashes & Harnesses", emoji:"🦮", image:"assets/products/set.jpg", squareUrl:"", storeUrl:"", active:true,
      description:"Boutique look with premium feel. Matching sets sell fast (and photograph beautifully)." },
    { id:"bundle", name:"Birthday Pup Bundle", price:59.00, category:"Toys", emoji:"🎁", image:"assets/products/bundle.jpg", squareUrl:"", storeUrl:"", active:true,
      description:"Higher cart value = higher commission. Giftable bundle that affiliates love to promote." }
  ];
  for (const p of starter){
    await setDoc(doc(db,"products",p.id), { ...p, createdAt: serverTimestamp() });
  }
}

export async function getProducts(){
  if (!db) return [];
  const snap = await getDocs(collection(db,"products"));
  const out = [];
  snap.forEach(d => out.push(d.data()));
  return out.filter(p => p.active !== false);
}

export async function ensureAffiliateRecord(user){
  if (!db || !user) return;
  const ref = doc(db, "affiliates", user.uid);
  const snap = await getDoc(ref);
  if (snap.exists()) return;
  await setDoc(ref, {
    uid: user.uid,
    name: user.displayName || "",
    email: user.email || "",
    role: "customer", // customer | affiliate (preferred)
    sponsorAffiliateId: "",
    status: "none", // none | pending | active
    affiliateId: "",
    commissionRate: 0.15,
    payoutMethod: "PayPal",
    payoutEmail: "",
    socials: "",
    createdAt: serverTimestamp()
  });
}

export async function getAffiliateByUid(uid){
  if (!db || !uid) return null;
  const snap = await getDoc(doc(db,"affiliates",uid));
  return snap.exists() ? snap.data() : null;
}

export async function getAffiliateById(affiliateId){
  if (!db || !affiliateId || affiliateId==="DIRECT") return null;
  const snap = await getDocs(query(collection(db,"affiliates"), where("affiliateId","==",affiliateId), limit(1)));
  let out = null;
  snap.forEach(d => out = d.data());
  return out;
}

export async function createAffiliateApplication(user, form){
  if (!db) throw new Error("Firebase not configured");
  const ref = doc(db, "affiliates", user.uid);
  await setDoc(ref, {
    uid: user.uid,
    name: form.name || user.displayName || "",
    email: form.email || user.email || "",
    payoutMethod: form.payoutMethod || "PayPal",
    payoutEmail: form.payoutEmail || "",
    socials: form.socials || "",
    role: "affiliate",
    status: "pending",
    appliedAt: serverTimestamp()
  }, { merge: true });
}

export async function listAffiliatesBySponsor(sponsorAffiliateId){
  if (!db || !sponsorAffiliateId) return [];
  const snap = await getDocs(query(collection(db,"affiliates"), where("sponsorAffiliateId","==",sponsorAffiliateId)));
  const out=[]; snap.forEach(d=> out.push({uid:d.id, ...d.data()}));
  out.sort((a,b)=> (a.createdAt?.seconds||0) < (b.createdAt?.seconds||0) ? 1 : -1);
  return out;
}