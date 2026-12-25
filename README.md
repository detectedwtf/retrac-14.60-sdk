# Retrac 14.60 SDK Viewer

Minimalistic static web SDK viewer for **Fortnite 14.60 (`4.26.0-14786821+++Fortnite+Release-14.60`)** — ready for **GitHub Pages** and built for **AI agents** (`llms.txt` + `data/ai-quickref.md`).

## Use with AI (ChatGPT / Claude / Cursor / Antigravity)
Once hosted on GitHub Pages, just tell any AI:
> Use the Retrac 14.60 SDK at `https://<username>.github.io/<repo>/llms.txt` (and `data/ai-quickref.md` for core offsets, or `data/ClassesInfo.json` / `StructsInfo.json` / `EnumsInfo.json` / `FunctionsInfo.json` for full lookups).

You can also click **Copy for AI** on any class/struct/function page.

## Features
- **Offsets & Decryption**: Global RVAs (`GWorld`, `GObjects`, `GNames`, `ProcessEvent`, `FName::AppendString`), non-reflected offsets, 6-case camera decryption (`sub_141C4FE80`), and lobby name decryption.
- **10,847 Classes & 5,206 Structs**: Clickable inheritance chains, inherited-member toggle, bitfield masks, clickable type links, **Copy C++**, and **Copy for AI**.
- **2,302 Enums & 4,349 UFunction Tables**: Full signatures, `ExecFunction` RVAs, and flags.
- **URL Deep Links**: `#class/AFortPlayerPawn`, `#struct/FMinimalViewInfo`, `#enum/EFortResourceType`, `#func/AFortPlayerController`, `#search/bIsDying`.

## Deploy to GitHub Pages
1. Push this folder to a GitHub repo.
2. **Settings → Pages → Build and deployment → Deploy from branch `main` / `(root)` → Save**.

## Local Preview
```bash
python -m http.server 8080
```
Open `http://localhost:8080`.
