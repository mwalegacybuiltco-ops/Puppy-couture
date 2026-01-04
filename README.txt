Dog Couture Boutique — V3 (Sidebar Tabs + Product Cards + Affiliate Back Office + Google Form Logging)
=================================================================================

IMPORTANT: Buttons won't work if you open index.html from Files/ZIP (file://).
Host it on HTTPS (Netlify / GitHub Pages / Vercel / Firebase Hosting).

WHAT'S NEW IN V3
----------------
- Left sidebar "tabs" for categories:
  Custom apparel, Collars & tags, Toys, Leashes & harnesses, Blankets & beds, Outerwear & shoes
- Product cards include emojis + full description card +:
  - Buy -> Square checkout URL (set in Admin)
  - View in Store -> your store page URL (set in Admin)
- Sign in / Sign up asks: Customer or Affiliate
- Affiliate back office:
  - Referral link for customers (#/?ref=ID)
  - Recruit link for new affiliates (#/account?mode=signup&aref=ID)
  - Downline list (recruited affiliates)
  - Stats: sales, pending, paid
- Optional Google Forms logging to Google Sheets using hidden form submit:
  customer, affiliate, purchase, commission

SETUP (Firebase)
----------------
1) Create Firebase project: console.firebase.google.com
2) Enable Auth: Authentication > Sign-in method > Email/Password ON
3) Firestore Database: create database
4) Add Web app: Project settings > Add app (Web)
5) Paste firebaseConfig into: js/firebaseConfig.js
6) Add your admin email to ADMIN_EMAILS in js/firebaseConfig.js

ADMIN
-----
- Open Admin tab (only your admin email sees it).
- Products: paste Square checkout link + store view link, edit emoji/description/price.

GOOGLE FORMS -> SHEETS (Optional)
--------------------------------
Create 4 Google Forms (each will have its own Sheet tab or its own Sheet file):
- Customer
- Affiliate
- Purchase
- Commission

For each form:
1) Click 3 dots -> Get pre-filled link.
2) Fill example answers -> submit -> copy the URL.
3) From that URL, grab:
   - actionUrl: https://docs.google.com/forms/d/e/FORM_ID/formResponse
   - entry IDs: entry.1234567890

Paste into js/integrations.js under GOOGLE_FORMS.

PICTURES
--------
Replace images in assets/products/ (keep same filenames), or switch to hosted URLs by editing Firestore product records later.
