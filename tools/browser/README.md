# Browser checks

These scripts drive a real browser against a server that runs. They are not part of `npm test`, because they need Playwright, and the project has no dependencies.

Install Playwright outside the project, start the server, then run a script with your password in the environment.

```bash
AMENDMENT_PASSWORD='your password' node tools/browser/fit.cjs 970x590,1440x900
```

- `fit.cjs`: the table fits the window at each size. It prints `FITS` or the number of pixels over.
- `tip.cjs`: a tooltip shows for each element in its list, by mouse and by keyboard.

The scripts sign in as `earchibald`. `tip.cjs` starts a new game, so do not run it during a game that you want to keep. Screenshots go to the temporary directory of the system.
