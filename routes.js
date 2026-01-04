import { ui } from "./ui.js";
import { db } from "./firebase.js";
import { collection, query, where, getDocs } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";

const esc = (s)=> (s||"").replace(/[&<>"]/g, c=>({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;" }[c]));
const money = (n)=> Number(n||0).toLocaleString(undefined,{style:"currency",currency:"CAD"});

const emojiForCat = (p)=> p.emoji || ({
  "Custom Apparel":"👕",
  "Collars & Tags":"🏷️",
  "Toys":"🧸",
  "Leashes & Harnesses":"🦮",
  "Blankets & Beds":"🛏️",
  "Outerwear & Shoes":"🥾"
}[p.category] || "🐾");

function productCard(p){
  const em = emojiForCat(p);
  return `
    <div class="card product">
      <img src="${esc(p.image)}" alt="${esc(p.name)}">
      <div class="row spread" style="margin-top:10px">
        <div class="h2">${em} ${esc(p.name)}</div>
        <div class="price">${money(p.price)}</div>
      </div>
      <div class="p">${esc(p.description||"")}</div>
      <div class="pills" style="margin-top:10px">
        <span class="pill">${esc(p.category||"")}</span>
        <span class="pill">Logo-ready</span>
      </div>
      <div class="row" style="margin-top:12px">
        <button class="btn" data-buy="${esc(p.id)}">Buy</button>
        <button class="ghost" data-view="${esc(p.id)}">View in Store</button>
      </div>
    </div>
  `;
}

async function loadAffiliateTotals(affiliateId){
  if (!db || !affiliateId) return {sales:0,pending:0,paid:0,rows:[]};
  const snap = await getDocs(query(collection(db,"referrals"), where("affiliateId","==",affiliateId)));
  let sales=0, pending=0, paid=0; const rows=[];
  snap.forEach(d=>{
    const r = d.data();
    sales += (r.orderAmount||0);
    if (r.status==="paid") paid += (r.commission||0);
    else pending += (r.commission||0);
    rows.push({docId:d.id, ...r});
  });
  rows.sort((a,b)=> (a.createdAt?.seconds||0) < (b.createdAt?.seconds||0) ? 1 : -1);
  return {sales,pending,paid,rows};
}

export const routes = {
  match(hash){
    const path = (hash||"#/").replace(/^#/,"");
    if (path==="" || path==="/") return this.store;
    if (path.startsWith("/affiliate")) return this.affiliate;
    if (path.startsWith("/account")) return this.account;
    if (path.startsWith("/admin")) return this.admin;
    return this.store;
  },

  store:{
    render({state}){
      const url = new URL(location.href);
      const cat = url.hash.includes("cat=") ? decodeURIComponent((url.hash.split("cat=")[1]||"").split("&")[0]) : "ALL";
      const ref = localStorage.getItem("ref");
      const refBadge = ref ? `<span class="badge">Referred by: ${esc(ref)}</span>` : "";
      const products = (cat==="ALL"||!cat) ? state.products : state.products.filter(p => (p.category||"")===cat);
      return `
        <div class="grid">
          <div class="card">
            <div class="h1">Shop the Boutique</div>
            <div class="p">Use the left tabs to browse categories. “Buy” opens your Square link. “View in store” opens your store page link.</div>
            <div class="pills" style="margin-top:10px">
              ${refBadge}
              ${cat && cat!=="ALL" ? `<span class="pill">Category: ${esc(cat)}</span>` : `<span class="pill">All categories</span>`}
              <span class="pill">Affiliate tracking</span>
            </div>
            <hr>
            <div class="row">
              <button class="btn" id="btnAffiliate">Affiliate back office</button>
              <button class="ghost" id="btnClearRef" ${ref?"":"disabled"}>Clear referral</button>
            </div>
          </div>

          <div id="prodGrid" class="grid">
            ${products.map(productCard).join("")}
          </div>
        </div>
      `;
    },
    bind({state,actions}){
      document.getElementById("btnAffiliate")?.addEventListener("click", ()=> actions.goto("/affiliate"));
      document.getElementById("btnClearRef")?.addEventListener("click", ()=> actions.clearRef());

      document.querySelectorAll("[data-buy]").forEach(b=>{
        b.addEventListener("click", ()=> actions.buy(b.dataset.buy));
      });
      document.querySelectorAll("[data-view]").forEach(b=>{
        b.addEventListener("click", ()=> actions.viewStore(b.dataset.view));
      });
    }
  },

  affiliate:{
    render({state}){
      const user = state.user;
      const aff = state.affiliate;
      if (!user){
        return `
          <div class="grid">
            <div class="card">
              <div class="h1">Sign in</div>
              <div class="p">Choose what you are signing in as.</div>
              <div class="pills" style="margin-top:10px">
                <label style="display:flex;gap:8px;align-items:center;margin:0">
                  <input type="radio" name="role" value="customer" checked> Customer
                </label>
                <label style="display:flex;gap:8px;align-items:center;margin:0">
                  <input type="radio" name="role" value="affiliate"> Affiliate
                </label>
              </div>
              <hr>
              <label>Email</label><input id="liEmail" class="input" placeholder="email">
              <label>Password</label><input id="liPass" class="input" type="password" placeholder="password">
              <div class="row" style="margin-top:12px">
                <button class="btn" id="btnLogin">Log In</button>
                <button class="ghost" id="btnGoSignup">Create Account</button>
              </div>
            </div>
          </div>
        `;
      }

      if (aff?.status==="active" && aff?.affiliateId){
        return `
          <div class="grid">
            <div class="card">
              <div class="row spread">
                <div>
                  <div class="h1">Affiliate back office</div>
                  <div class="p">ID: <b>${esc(aff.affiliateId)}</b> • Commission: <b>${Math.round((aff.commissionRate||0.15)*100)}%</b></div>
                </div>
                <button class="ghost" id="btnLogout">Log out</button>
              </div>
              <hr>

              <div class="grid" style="grid-template-columns:repeat(2,minmax(0,1fr));gap:12px">
                <div class="card">
                  <div class="h2">Your customer referral link</div>
                  <div class="p" style="margin-top:8px"><code style="font-weight:900">#/?ref=${esc(aff.affiliateId)}</code></div>
                  <button class="btn" id="btnCopy" style="margin-top:10px">Copy link</button>
                  <div class="small" style="margin-top:8px">Customers who open this link are credited to you.</div>
                </div>
                <div class="card">
                  <div class="h2">Recruit another affiliate</div>
                  <div class="p" style="margin-top:8px"><code style="font-weight:900">#/account?mode=signup&aref=${esc(aff.affiliateId)}</code></div>
                  <button class="btn" id="btnCopyRecruit" style="margin-top:10px">Copy recruit link</button>
                  <div class="small" style="margin-top:8px">New affiliate signups are tagged as your downline.</div>
                </div>
              </div>

              <div class="card" style="margin-top:12px">
                <div class="row spread"><div class="h2">Your stats</div><button class="ghost" id="btnRefresh">Refresh</button></div>
                <div id="affStats" class="p" style="margin-top:8px">Loading…</div>
                <div id="affTable" style="margin-top:10px"></div>
              </div>

              <div class="card" style="margin-top:12px">
                <div class="row spread"><div class="h2">Your recruited affiliates</div><button class="ghost" id="btnLoadDownline">Load</button></div>
                <div id="downline" class="small" style="margin-top:10px">No data loaded yet.</div>
              </div>
            </div>
          </div>
        `;
      }

      const status = (aff?.status||"none").toUpperCase();
      return `
        <div class="grid">
          <div class="card">
            <div class="h1">Become an Affiliate</div>
            <div class="p">Apply below. Once approved, you’ll get an affiliate ID + full back office.</div>
            <div class="notice small" style="margin-top:10px"><b>Status:</b> ${esc(status)}</div>
            <hr>
            <label>Name</label><input id="apName" class="input" value="${esc(user.displayName||"")}" placeholder="Name">
            <label>Email</label><input id="apEmail" class="input" value="${esc(user.email||"")}" placeholder="Email">
            <label>Payout Method</label>
            <select id="apMethod" class="input"><option>PayPal</option><option>E-Transfer</option></select>
            <label>Payout Email</label><input id="apPayout" class="input" value="${esc(aff?.payoutEmail||"")}" placeholder="payout email">
            <label>Socials (optional)</label><input id="apSocial" class="input" value="${esc(aff?.socials||"")}" placeholder="IG/FB handle">
            <div class="row" style="margin-top:12px">
              <button class="btn" id="btnApply">Submit Application</button>
              <button class="ghost" id="btnLogout">Log out</button>
            </div>
          </div>
        </div>
      `;
    },
    bind({state,actions}){
      if (!state.user){
        document.getElementById("btnLogin")?.addEventListener("click", async ()=>{
          const role = document.querySelector('input[name="role"]:checked')?.value || "customer";
          localStorage.setItem("role", role);
          try{ await actions.login(document.getElementById("liEmail").value.trim(), document.getElementById("liPass").value.trim()); }
          catch(e){ ui.toast(e.message||"Login failed"); }
        });
        document.getElementById("btnGoSignup")?.addEventListener("click", ()=> actions.goto("/account?mode=signup"));
        return;
      }

      document.getElementById("btnLogout")?.addEventListener("click", ()=> actions.logout());

      const aff = state.affiliate;
      if (aff?.status==="active" && aff?.affiliateId){
        document.getElementById("btnCopy")?.addEventListener("click", async ()=>{
          const link = `${location.origin}${location.pathname}#/?ref=${aff.affiliateId}`;
          await navigator.clipboard.writeText(link);
          ui.toast("Copied");
        });
        document.getElementById("btnCopyRecruit")?.addEventListener("click", async ()=>{
          const link = `${location.origin}${location.pathname}#/account?mode=signup&aref=${aff.affiliateId}`;
          await navigator.clipboard.writeText(link);
          ui.toast("Copied");
        });

        const load = async ()=>{
          const t = await loadAffiliateTotals(aff.affiliateId);
          document.getElementById("affStats").textContent =
            `Sales: ${money(t.sales)}  •  Pending: ${money(t.pending)}  •  Paid: ${money(t.paid)}`;
          const rows = t.rows.slice(0,25);
          document.getElementById("affTable").innerHTML = rows.length ? `
            <table class="table">
              <thead><tr><th>Product</th><th>Order</th><th>Comm.</th><th>Status</th></tr></thead>
              <tbody>
                ${rows.map(r=>`
                  <tr>
                    <td>${esc(r.productName||"")}</td>
                    <td>${money(r.orderAmount||0)}</td>
                    <td>${money(r.commission||0)}</td>
                    <td><span class="pill">${esc((r.status||"").toUpperCase())}</span></td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          ` : `<div class="small">No referrals yet.</div>`;
        };
        load();
        document.getElementById("btnRefresh")?.addEventListener("click", load);

        document.getElementById("btnLoadDownline")?.addEventListener("click", async ()=>{
          const dl = await actions.loadDownline();
          document.getElementById("downline").innerHTML = dl.length ? `
            <div class="grid">
              ${dl.map(x=>`<div class="card"><b>${esc(x.name||x.email||"")}</b><div class="small">${esc(x.email||"")}</div><div class="small">Status: ${(x.status||"none").toUpperCase()}</div></div>`).join("")}
            </div>
          ` : "No recruited affiliates found yet.";
        });

        return;
      }

      document.getElementById("btnApply")?.addEventListener("click", async ()=>{
        try{
          await actions.applyAffiliate({
            name: document.getElementById("apName").value.trim(),
            email: document.getElementById("apEmail").value.trim(),
            payoutMethod: document.getElementById("apMethod").value,
            payoutEmail: document.getElementById("apPayout").value.trim(),
            socials: document.getElementById("apSocial").value.trim(),
          });
        }catch(e){ ui.toast(e.message||"Could not submit"); }
      });
    }
  },

  account:{
    render({state}){
      const user = state.user;
      const mode = (window.location.hash||"").includes("mode=signup") ? "signup" : "login";
      const aref = (window.location.hash||"").match(/\baref=([A-Za-z0-9_-]+)/)?.[1] || "";
      if (user){
        return `
          <div class="grid">
            <div class="card">
              <div class="h1">Account</div>
              <div class="p">Signed in as <b>${esc(user.email||"")}</b></div>
              <hr>
              <div class="row">
                <a class="btn" href="#/affiliate" style="text-decoration:none;display:inline-flex;align-items:center;justify-content:center">Go to Affiliate</a>
                <button class="ghost" id="btnLogout">Log out</button>
              </div>
            </div>
          </div>
        `;
      }
      return `
        <div class="grid">
          <div class="card">
            <div class="h1">${mode==="signup"?"Create account":"Log in"}</div>
            ${mode==="signup" ? `
              <div class="p">Are you signing up as a customer or affiliate?</div>
              <div class="pills" style="margin-top:10px">
                <label style="display:flex;gap:8px;align-items:center;margin:0"><input type="radio" name="role2" value="customer" checked> Customer</label>
                <label style="display:flex;gap:8px;align-items:center;margin:0"><input type="radio" name="role2" value="affiliate"> Affiliate</label>
              </div>
              ${aref ? `<div class="notice small" style="margin-top:10px"><b>Recruited by:</b> ${esc(aref)}</div>` : ``}
              <label>Name</label><input id="suName" class="input" placeholder="Your name">
            ` : ""}
            <label>Email</label><input id="${mode==="signup"?"suEmail":"liEmail2"}" class="input" placeholder="email">
            <label>Password</label><input id="${mode==="signup"?"suPass":"liPass2"}" class="input" type="password" placeholder="password">
            <div class="row" style="margin-top:12px">
              <button class="btn" id="${mode==="signup"?"btnSignup":"btnLogin2"}">${mode==="signup"?"Create account":"Log in"}</button>
              <a class="ghost" href="#/account?mode=${mode==="signup"?"login":"signup"}" style="text-decoration:none;display:inline-flex;align-items:center;justify-content:center">${mode==="signup"?"I have an account":"Create account"}</a>
            </div>
          </div>
        </div>
      `;
    },
    bind({state,actions}){
      if (state.user){
        document.getElementById("btnLogout")?.addEventListener("click", ()=> actions.logout());
        return;
      }
      const mode = (window.location.hash||"").includes("mode=signup") ? "signup" : "login";
      if (mode==="signup"){
        document.getElementById("btnSignup")?.addEventListener("click", async ()=>{
          const role = document.querySelector('input[name="role2"]:checked')?.value || "customer";
          localStorage.setItem("role", role);
          try{
            await actions.signup(
              document.getElementById("suName").value.trim(),
              document.getElementById("suEmail").value.trim(),
              document.getElementById("suPass").value.trim()
            );
            actions.goto(role==="affiliate" ? "/affiliate" : "/");
          }catch(e){ ui.toast(e.message||"Signup failed"); }
        });
      }else{
        document.getElementById("btnLogin2")?.addEventListener("click", async ()=>{
          try{
            await actions.login(document.getElementById("liEmail2").value.trim(), document.getElementById("liPass2").value.trim());
            actions.goto("/");
          }catch(e){ ui.toast(e.message||"Login failed"); }
        });
      }
    }
  },

  admin:{
    render({state}){
      if (!state.isAdmin) return `<div class="card"><div class="h1">Admin</div><div class="p">Not authorized.</div></div>`;
      return `
        <div class="grid">
          <div class="card">
            <div class="h1">Admin</div>
            <div class="p">Set product “Square checkout link” + product “Store view link”. Approve affiliates and mark commissions paid.</div>
            <hr>
            <div class="pills">
              <button class="ghost" id="tabProducts">Products</button>
              <button class="ghost" id="tabAffiliates">Affiliates</button>
              <button class="ghost" id="tabReferrals">Purchases/Commissions</button>
            </div>
          </div>
          <div id="adminBody" class="card"><div class="p">Choose a tab.</div></div>
        </div>
      `;
    },
    bind({state,actions}){
      if (!state.isAdmin) return;
      const body = document.getElementById("adminBody");

      const showProducts = ()=>{
        body.innerHTML = `
          <div class="h2">Products</div>
          <div class="small">Square URL = where Buy goes. Store URL = where View in Store goes.</div>
          <hr>
          <div class="grid">
            ${state.products.map(p=>`
              <div class="card">
                <div class="row spread">
                  <div><b>${esc(p.name)}</b><div class="small">${esc(p.id)} • ${money(p.price)} • ${esc(p.category||"")}</div></div>
                  <span class="pill">${esc(p.emoji || "")}</span>
                </div>
                <label>Emoji</label>
                <input class="input" data-emoji="${esc(p.id)}" value="${esc(p.emoji||"")}">
                <label>Description</label>
                <input class="input" data-desc="${esc(p.id)}" value="${esc(p.description||"")}">
                <label>Price</label>
                <input class="input" data-price="${esc(p.id)}" value="${esc(String(p.price))}">
                <label>Square Checkout URL</label>
                <input class="input" data-square="${esc(p.id)}" value="${esc(p.squareUrl||"")}" placeholder="https://square.link/u/...">
                <label>Store View URL</label>
                <input class="input" data-store="${esc(p.id)}" value="${esc(p.storeUrl||"")}" placeholder="https://yourstore.com/product/...">
                <div class="row" style="margin-top:10px">
                  <button class="btn" data-save="${esc(p.id)}">Save</button>
                </div>
              </div>
            `).join("")}
          </div>
        `;
        body.querySelectorAll("[data-save]").forEach(btn=>{
          btn.addEventListener("click", async ()=>{
            const id = btn.dataset.save;
            const p = state.products.find(x=>x.id===id);
            const price = parseFloat(body.querySelector(`[data-price="${id}"]`).value);
            const squareUrl = body.querySelector(`[data-square="${id}"]`).value.trim();
            const storeUrl = body.querySelector(`[data-store="${id}"]`).value.trim();
            const description = body.querySelector(`[data-desc="${id}"]`).value.trim();
            const emoji = body.querySelector(`[data-emoji="${id}"]`).value.trim();
            await actions.adminSaveProduct({ ...p, price, squareUrl, storeUrl, description, emoji });
          });
        });
      };

      const showAffiliates = async ()=>{
        const rows = await actions.adminListAffiliates();
        body.innerHTML = `
          <div class="h2">Affiliates</div>
          <div class="small">Approve pending users by assigning an Affiliate ID + commission rate.</div>
          <hr>
          <div class="grid">
            ${rows.map(a=>`
              <div class="card">
                <div class="row spread">
                  <div>
                    <b>${esc(a.name||a.email||"")}</b>
                    <div class="small">${esc(a.email||"")}</div>
                    ${a.sponsorAffiliateId ? `<div class="small">Sponsor: ${esc(a.sponsorAffiliateId)}</div>`:""}
                  </div>
                  <span class="pill">${esc((a.status||"none").toUpperCase())}</span>
                </div>
                <label>Affiliate ID</label>
                <input class="input" data-aid="${esc(a.uid)}" value="${esc(a.affiliateId||"")}" placeholder="e.g. LISA46">
                <label>Commission Rate</label>
                <input class="input" data-rate="${esc(a.uid)}" value="${esc(String(a.commissionRate ?? 0.15))}" placeholder="0.15">
                <div class="row" style="margin-top:10px">
                  <button class="btn" data-approve="${esc(a.uid)}">Approve / Update</button>
                </div>
              </div>
            `).join("")}
          </div>
        `;
        body.querySelectorAll("[data-approve]").forEach(btn=>{
          btn.addEventListener("click", async ()=>{
            const uid = btn.dataset.approve;
            const aid = body.querySelector(`[data-aid="${uid}"]`).value.trim();
            const rate = parseFloat(body.querySelector(`[data-rate="${uid}"]`).value);
            if (!aid){ ui.toast("Affiliate ID required"); return; }
            await actions.adminApproveAffiliate(uid, { affiliateId: aid, commissionRate: rate });
            ui.toast("Saved");
          });
        });
      };

      const showReferrals = async ()=>{
        const rows = await actions.adminListReferrals();
        body.innerHTML = `
          <div class="h2">Purchases & commissions</div>
          <div class="small">Created when customer clicks Buy (before Square checkout opens). Mark Paid after you confirm payment and payout.</div>
          <hr>
          <div style="overflow:auto">
            <table class="table">
              <thead><tr><th>Affiliate</th><th>Product</th><th>Order</th><th>Comm.</th><th>Status</th><th></th></tr></thead>
              <tbody>
                ${rows.map(r=>`
                  <tr>
                    <td>${esc(r.affiliateId||"DIRECT")}</td>
                    <td>${esc(r.productName||"")}</td>
                    <td>${money(r.orderAmount||0)}</td>
                    <td>${money(r.commission||0)}</td>
                    <td><span class="pill">${esc((r.status||"").toUpperCase())}</span></td>
                    <td>${r.status==="paid" ? "" : `<button class="btn ok" data-paid="${esc(r.docId)}">Mark Paid</button>`}</td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>
        `;
        body.querySelectorAll("[data-paid]").forEach(btn=>{
          btn.addEventListener("click", async ()=>{
            await actions.adminMarkReferralPaid(btn.dataset.paid);
            ui.toast("Marked paid");
          });
        });
      };

      document.getElementById("tabProducts")?.addEventListener("click", showProducts);
      document.getElementById("tabAffiliates")?.addEventListener("click", showAffiliates);
      document.getElementById("tabReferrals")?.addEventListener("click", showReferrals);

      showProducts();
    }
  }
};