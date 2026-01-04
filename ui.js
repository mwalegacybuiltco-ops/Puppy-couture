export const ui = {
  toast(msg){
    const el = document.createElement("div");
    el.textContent = msg;
    el.style.position = "fixed";
    el.style.left = "50%";
    el.style.bottom = "20px";
    el.style.transform = "translateX(-50%)";
    el.style.background = "rgba(20,20,26,0.92)";
    el.style.color = "white";
    el.style.padding = "10px 12px";
    el.style.borderRadius = "14px";
    el.style.fontWeight = "900";
    el.style.zIndex = "99";
    document.body.appendChild(el);
    setTimeout(()=> el.remove(), 2200);
  }
};