# VICE-SE — Communication Without Barriers

A responsive web app prototype for voice translation, text-to-speech, and accessible communication tools. It is built with React + Vite and can be deployed as a website. The project is structured so it can later be wrapped as an Android app with Capacitor.

## What works in this prototype

- Responsive dashboard for mobile and desktop.
- Voice input using the browser's Web Speech API where supported.
- Text translation through the MyMemory demo translation endpoint.
- Spoken playback through the browser's Speech Synthesis API.
- Text-to-speech composer and quick phrase board.
- Camera preview using browser camera permission.
- Two-speaker translation workflow.
- Larger-text accessibility toggle.

## Important limitations — please read

This is a **working prototype, not the complete production VICE-SE vision**.

- Automatic sign-language recognition is **not implemented**. The visual communication screen currently offers camera preview and quick phrases only. Reliable sign-language interpretation requires language-specific datasets, an appropriate trained model, and testing with sign-language users and experts.
- Speech recognition depends on browser/device support. Chrome generally has better support than many mobile browsers.
- Translation uses a public demo endpoint. Do not send confidential, medical, financial, or other sensitive information through it. For a real launch, use a trusted translation provider through a secure backend, with privacy and consent controls.
- Browser speech voices and available languages vary by device.
- Do not rely on this prototype for emergencies, medical decisions, legal matters, or other critical conversations.

## Run locally

You need Node.js 20 or newer.

```bash
npm install
npm run dev
```

Open the local URL printed by Vite. For phone testing, your phone and development computer should be on the same Wi-Fi network; open the network URL Vite prints.

Build for deployment:

```bash
npm run build
```

## Publish the website with GitHub Pages

1. Create a GitHub account and a new **public** repository named `voxera`.
2. Upload the project files and folders from this project to the repository (do not upload the ZIP file as your only project file).
3. In the repository, open **Settings → Pages**.
4. Under **Build and deployment**, choose **GitHub Actions**.
5. Add the workflow file at `.github/workflows/deploy.yml` (included in this project).
6. Wait for the Actions workflow to finish. GitHub will show your website URL under Settings → Pages.

The included workflow builds the Vite app and deploys it. The Vite config uses a relative base path so it can work from a GitHub project URL.

## Turn it into an Android app later

The web app is mobile responsive and installable as a PWA-capable site. To create a signed Android APK/AAB, use a computer or a cloud development environment with Node.js and Android tooling. Capacitor is a suitable next step:

```bash
npm install @capacitor/core @capacitor/cli
npx cap init VISE-SE com.vice-se.app --web-dir=dist
npm install @capacitor/android
npm run build
npx cap add android
npx cap sync android
npx cap open android
```

Android Studio is needed for the normal native Android build/signing workflow. The web version can be used from Chrome on Android without building an APK.

## Suggested next development milestones

1. Replace demo translation with a secure backend and a production-grade translation provider.
2. Add user-controlled language/voice preferences and stronger error handling.
3. Co-design sign-language features with Deaf sign-language users; select one sign language for the first release and build a properly consented dataset/model.
4. Add accessibility testing, privacy review, and real-user evaluation.
5. Add accounts only if necessary; keep the first release simple.
