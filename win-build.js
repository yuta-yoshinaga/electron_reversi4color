const path = require("node:path");
const appPackage = require("./docs/package.json");
const toolsPackage = require("./package.json");

function options(version = appPackage.version) {
    if (typeof version !== "string" || !/^\d+\.\d+\.\d+$/.test(version)) {
        throw new Error("Invalid version");
    }
    return {
        name: appPackage.name,
        dir: path.join(__dirname, "docs"),
        out: __dirname,
        icon: path.join(__dirname, "docs/local/icon.ico"),
        platform: "win32",
        arch: "x64",
        electronVersion: toolsPackage.devDependencies.electron,
        overwrite: true,
        asar: false,
        appVersion: version,
        sanitizePackageJson: [(manifest) => ({ ...manifest, version })],
        appCopyright: `Copyright (C) 2017 ${appPackage.author}.`,
        win32metadata: {
            CompanyName: "Y.Y Magic",
            FileDescription: appPackage.name,
            OriginalFilename: `${appPackage.name}.exe`,
            ProductName: appPackage.name,
            InternalName: appPackage.name,
        },
    };
}

module.exports = { options };

async function build(version) {
    const { packager } = await import("@electron/packager");
    const appPaths = await packager(options(version));
    console.log(`Done: ${appPaths}`);
}

if (require.main === module) {
    build(process.argv[2]).catch((error) => {
        console.error(error);
        process.exitCode = 1;
    });
}
