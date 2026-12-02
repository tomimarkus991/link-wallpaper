# Link wallpaper

Link walks around your desktop with his panda, leaving paw prints. Now and then he gets the zoomies, chases a ball, finds a stick, or runs off without his panda.

## Install

1. Install the free **Lively Wallpaper**: [lively_setup_x86_full_v2210.exe](https://github.com/lively-community/lively/releases/download/v2.2.1.0/lively_setup_x86_full_v2210.exe). Not the Microsoft Store one, which needs a subscription.
   Install **Git** from [git-scm.com](https://git-scm.com/download/win).
2. In Lively, go to **Settings → General**, scroll down and click the wallpaper folder path. Open the `wallpapers` folder inside it.
3. Right-click inside `wallpapers` → **Open in Terminal**, and run:

   ```
   git clone https://github.com/tomimarkus991/link-wallpaper.git
   ```

4. Quit Lively fully (right-click its tray icon → **Exit**) and start it again. Set **Link and Panda** as your wallpaper.

## Update

Paste this into the File Explorer address bar to open the folder:

```
%LocalAppData%\Lively Wallpaper\Library\wallpapers\link-wallpaper
```

(That's the same as `C:\Users\<your name>\AppData\Local\Lively Wallpaper\Library\wallpapers\link-wallpaper`.)

Right-click inside it → **Open in Terminal**, run `git pull`, then quit Lively from the tray and start it again.

## Your own background

In Lively, right-click **Link and Panda** → **Customize**. Next to **Background picture**, click the add-file button, pick your picture, and select it in the dropdown.
