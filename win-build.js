const path = require("node:path");
const appPackage = require("./docs/package.json");
const toolsPackage = require("./package.json");

const options = {
    name: appPackage.name,
    dir: path.join(__dirname, "docs"),
    out: __dirname,
    icon: path.join(__dirname, "docs/images/favicon.ico"),
    platform: "win32",
    arch: "x64",
    electronVersion: toolsPackage.devDependencies.electron,
    overwrite: true,
    asar: false,
    appVersion: appPackage.version,
    appCopyright: `Copyright (C) 2017 ${appPackage.author}.`,
    win32metadata: {
        CompanyName: "Y.Y Magic",
        FileDescription: appPackage.name,
        OriginalFilename: `${appPackage.name}.exe`,
        ProductName: appPackage.name,
        InternalName: appPackage.name,
    },
};

module.exports = options;

async function build() {
    const { packager } = await import("@electron/packager");
    const appPaths = await packager(options);
    console.log(`Done: ${appPaths}`);
}

if (require.main === module) {
    build().catch((error) => {
        console.error(error);
        process.exitCode = 1;
    });
}
