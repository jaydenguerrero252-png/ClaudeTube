ClaudeTube for Netlify

1. Install Node.js (nodejs.org), then open a terminal in this folder.
2. npm install
3. npx netlify-cli login
4. npx netlify-cli deploy --prod
   (first time it asks you to create or pick a site; use "public" as the publish folder)

Do NOT drag and drop the folder: Netlify's drag and drop skips the install step the storage needs.
You can also push this folder to GitHub and connect the repo in Netlify, which installs everything automatically.
