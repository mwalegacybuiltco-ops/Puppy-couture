// Optional: Google Forms -> Google Sheets logging (no API keys required)
//
// How it works:
// - You create Google Forms (customer, affiliate, purchase, commission). Each form writes to its own Sheet tab.
// - In each form, click the 3 dots -> Get pre-filled link. Fill example values, submit, then copy the link.
// - From that pre-filled link, we extract the "formResponse" URL + entry IDs.
// - Paste those into the config below.
//
// If you don't want Google Forms logging yet, leave these blank and it won't run.

export const GOOGLE_FORMS = {
  customer: {
    // Example:
    // actionUrl: "https://docs.google.com/forms/d/e/FORM_ID/formResponse",
    // entries: { name: "entry.123", email: "entry.456", role: "entry.789", sponsor: "entry.999" }
    actionUrl: "",
    entries: {}
  },
  affiliate: {
    actionUrl: "",
    entries: {}
  },
  purchase: {
    actionUrl: "",
    entries: {}
  },
  commission: {
    actionUrl: "",
    entries: {}
  }
};

export function postToGoogleForm(actionUrl, fields){
  if (!actionUrl) return false;
  try{
    const iframe = document.createElement("iframe");
    iframe.name = "hidden_iframe_" + Math.random().toString(16).slice(2);
    iframe.style.display = "none";
    document.body.appendChild(iframe);

    const form = document.createElement("form");
    form.action = actionUrl;
    form.method = "POST";
    form.target = iframe.name;

    Object.entries(fields || {}).forEach(([k,v])=>{
      if (v===undefined || v===null) return;
      const input = document.createElement("input");
      input.type = "hidden";
      input.name = k; // should be entry.xxxxx
      input.value = String(v);
      form.appendChild(input);
    });

    document.body.appendChild(form);
    form.submit();

    setTimeout(()=>{ form.remove(); iframe.remove(); }, 1500);
    return true;
  }catch(e){
    console.warn("Google Form submit failed", e);
    return false;
  }
}
