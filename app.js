import { initFirebase, auth, db } from "./firebase.js";
import { ADMIN_EMAILS } from "./firebaseConfig.js";
import { routes } from "./routes.js";
import { ui } from "./ui.js";
import { GOOGLE_FORMS, postToGoogleForm } from "./integrations.js";
import { seedIfEmpty, getProducts, getAffiliateByUid, getAffiliateById, createAffiliateApplication, ensureAffiliateRecord, listAffiliatesBySponsor } from "./data.js";

import { onAuthStateChanged, signOut, signInWithEmailAndPassword, createUserWithEmailAndPassword, updateProfile } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";
import { doc, setDoc, addDoc, collection, updateDoc, serverTimestamp, getDocs } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";

initFirebase();

// PWA service worker
if ("serviceWorker" in navigator) window.addEventListener("load", ()=> navigator.serviceWorker.register("./sw.js"));

// install prompt
let deferredPrompt=null;
const installBtn=document.getElementById("installBtn");
window.addEventListener("beforeinstallprompt",(e)=>{e.preventDefault();deferredPrompt=e;installBtn.classList.remove("hidden");});
installBtn?.addEventListener("click", async ()=>{ if(!deferredPrompt) return; deferredPrompt.prompt(); await deferredPrompt.userChoice; deferredPrompt=null; installBtn.classList.add("hidden"); });

// Sidebar controls
const sidebar = document.getElementById("sidebar");
const backdrop = document.getElementById("backdrop");
const menuBtn = document.getElementById("menuBtn");
const closeMenuBtn = document.getElementById("closeMenuBtn");
function openMenu(){ sidebar.classList.add("open"); backdrop.classList.remove("hidden"); }
function closeMenu(){ sidebar.classList.remove("open"); backdrop.classList.add("hidden"); }
menuBtn?.addEventListener("click", openMenu);
closeMenuBtn?.addEventListener("click", closeMenu);
backdrop?.addEventListener("click", closeMenu);
sidebar?.addEventListener("click",(e)=>{
  const t = e.target;
  if (t?.classList?.contains("sidelink")) closeMenu();
});

const view=document.getElementById("view");
const adminLink=document.getElementById("adminLink");

const state={ user:null, affiliate:null, isAdmin:false, products:[] };

function getRefFromHash(){
  const h=window.location.hash||"#/";
  const m=h.match(/\bref=([A-Za-z0-9_-]+)/);
  return m? m[1] : null;
}
function persistRef(){
  const r=getRefFromHash();
  if(r) localStorage.setItem("ref", r);
}

function getAffiliateRecruitFromHash(){
  const h=window.location.hash||"";
  const m=h.match(/\baref=([A-Za-z0-9_-]+)/);
  return m? m[1] : "";
}

async function refreshProducts(){ state.products = await getProducts(); }
async function refreshAffiliate(){ state.affiliate = state.user ? await getAffiliateByUid(state.user.uid) : null; }

function render(){
  persistRef();
  const isAdmin = state.isAdmin;
  if (isAdmin) adminLink.classList.remove("hidden"); else adminLink.classList.add("hidden");
  const hash=window.location.hash||"#/";
  const route = routes.match(hash);
  view.innerHTML = route.render({state});
  route.bind({state, actions});
}

function tryGoogleForm(type, payload){
  const cfg = GOOGLE_FORMS[type];
  if (!cfg?.actionUrl || !cfg?.entries) return;
  const fields = {};
  Object.entries(cfg.entries).forEach(([key, entryId])=>{
    if (!entryId) return;
    fields[entryId] = payload[key] ?? "";
  });
  postToGoogleForm(cfg.actionUrl, fields);
}

const actions={
  goto(path){ window.location.hash = path; },
  closeMenu,
  async logout(){ await signOut(auth); },
  async login(email,pass){ await signInWithEmailAndPassword(auth,email,pass); },
  async signup(name,email,pass){
    const cred = await createUserWithEmailAndPassword(auth,email,pass);
    if(name) await updateProfile(cred.user,{displayName:name});
    await ensureAffiliateRecord(cred.user);

    // tag sponsor if signup came from recruit link
    const sponsor = getAffiliateRecruitFromHash();
    if (sponsor){
      await updateDoc(doc(db,"affiliates",cred.user.uid), { sponsorAffiliateId: sponsor, updatedAt: serverTimestamp() });
    }

    // Google form log: customer/affiliate signup
    const role = localStorage.getItem("role") || "customer";
    tryGoogleForm("customer", { name, email, role, sponsor });

    if (role === "affiliate"){
      // pre-create affiliate intent
      await updateDoc(doc(db,"affiliates",cred.user.uid), { role:"affiliate", updatedAt: serverTimestamp() });
    }
  },
  clearRef(){ localStorage.removeItem("ref"); ui.toast("Referral cleared"); render(); },

  async buy(productId){
    // Lock referral + create purchase/commission record, then open Square
    if(!db) { ui.toast("Admin: configure Firebase first."); return; }
    const product = state.products.find(p=>p.id===productId);
    if(!product) { ui.toast("Product not found."); return; }
    const affiliateId = localStorage.getItem("ref") || "DIRECT";
    const affiliate = await getAffiliateById(affiliateId);
    const rate = affiliate?.commissionRate ?? 0.15;
    const commission = +(product.price * rate).toFixed(2);

    // log purchase/referral (pending)
    const docRef = await addDoc(collection(db,"referrals"), {
      productId: product.id,
      productName: product.name,
      orderAmount: product.price,
      commissionRate: rate,
      commission,
      affiliateId,
      status: "pending",
      createdAt: serverTimestamp()
    });

    // Google form log: purchase
    tryGoogleForm("purchase", {
      affiliateId,
      productName: product.name,
      orderAmount: product.price,
      commission
    });

    if (!product.squareUrl){
      ui.toast("Admin: add Square checkout link in Admin > Products.");
      return;
    }
    window.open(product.squareUrl, "_blank");
    ui.toast("Opened Square checkout");
  },

  viewStore(productId){
    const product = state.products.find(p=>p.id===productId);
    if (!product){ ui.toast("Product not found"); return; }
    if (!product.storeUrl){ ui.toast("Admin: add Store View URL in Admin > Products."); return; }
    window.open(product.storeUrl, "_blank");
  },

  async applyAffiliate(form){
    if(!state.user) throw new Error("Sign in first.");
    await createAffiliateApplication(state.user, form);
    ui.toast("Application submitted.");
    // Google form log: affiliate application
    tryGoogleForm("affiliate", {
      name: form.name,
      email: form.email,
      payoutMethod: form.payoutMethod,
      payoutEmail: form.payoutEmail,
      socials: form.socials
    });
    await refreshAffiliate();
    render();
  },

  async loadDownline(){
    const aff = state.affiliate;
    if (!aff?.affiliateId) return [];
    return await listAffiliatesBySponsor(aff.affiliateId);
  },

  // Admin helpers
  async adminSaveProduct(p){
    if(!state.isAdmin) throw new Error("Not authorized.");
    await setDoc(doc(db,"products",p.id), p, {merge:true});
    await refreshProducts();
  },
  async adminListAffiliates(){
    if(!state.isAdmin) return [];
    const snap = await getDocs(collection(db,"affiliates"));
    const rows=[]; snap.forEach(d=> rows.push({uid:d.id, ...d.data()}));
    rows.sort((a,b)=> (a.status||"").localeCompare(b.status||""));
    return rows;
  },
  async adminApproveAffiliate(uid, fields){
    if(!state.isAdmin) throw new Error("Not authorized.");
    await updateDoc(doc(db,"affiliates",uid), { status:"active", affiliateId:fields.affiliateId, commissionRate:fields.commissionRate, updatedAt: serverTimestamp() });
  },
  async adminListReferrals(){
    if(!state.isAdmin) return [];
    const snap = await getDocs(collection(db,"referrals"));
    const rows=[]; snap.forEach(d=> rows.push({docId:d.id, ...d.data()}));
    rows.sort((a,b)=> (a.createdAt?.seconds||0) < (b.createdAt?.seconds||0) ? 1 : -1);
    return rows;
  },
  async adminMarkReferralPaid(docId){
    if(!state.isAdmin) throw new Error("Not authorized.");
    await updateDoc(doc(db,"referrals",docId), { status:"paid", paidAt: serverTimestamp() });
    // Google form log: commission paid (if configured)
    tryGoogleForm("commission", { referralId: docId, status:"paid" });
  }
};

onAuthStateChanged(auth, async (user)=>{
  state.user=user;
  state.isAdmin=!!(user?.email && ADMIN_EMAILS.includes(user.email));
  await seedIfEmpty();
  await refreshProducts();
  if(user) await ensureAffiliateRecord(user);
  await refreshAffiliate();
  render();
});

window.addEventListener("hashchange", render);
window.addEventListener("load", render);
