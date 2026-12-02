# Installation

Install a release binary to run `haze` on local files or in CI. You can also build the checker
with Lean's toolchain, run it in Docker, or try a model in the
[playground](https://haze-lang.pages.dev/play/) without installing anything.

## Prebuilt binaries

Releases include binaries for x86-64 Linux, Apple silicon macOS, and x86-64 Windows. The
install scripts download the latest release by default. Before installing a download, the
script compares the archive's checksum with `SHA256SUMS` from that release and stops if they differ.

On Linux and macOS:

```sh
curl -sSfL https://raw.githubusercontent.com/ritabratamaiti/haze-lang/main/install.sh | sh
```

The script installs `haze` in `~/.local/bin`. If it reports that the directory isn't on
`PATH`, add it before running `haze` by name.

On Windows, in PowerShell:

```powershell
irm https://raw.githubusercontent.com/ritabratamaiti/haze-lang/main/install.ps1 | iex
```

The script installs `haze.exe` in `%LOCALAPPDATA%\Programs\haze` and adds that directory to
your user `PATH`. Open a new terminal to use the updated path.

Print the installed version:

```sh
haze --version
```

To select a release, installation directory, or source, set these variables before running the script:

| Variable | Effect |
|---|---|
| `HAZE_VERSION` | The release to install, such as `v0.1.0`. The default is the latest release. |
| `HAZE_INSTALL_DIR` | Where to put the `haze` command. |
| `HAZE_FROM_SOURCE` | Set to `1` to build Haze from source instead of downloading a binary. |
| `HAZE_ARCHIVE` | Install from a release archive you have already downloaded. Check that copy against the release's `SHA256SUMS` yourself. |
| `HAZE_SOURCE_DIR` | Build from a local checkout of the repository. |

For a manual install, download the archive for your platform from the
[releases page](https://github.com/ritabratamaiti/haze-lang/releases). Check its checksum and
extract it. The archive contains both the binary and the examples. With `haze` on `PATH`, run
`haze examples/payments_retry.hz` from the extracted directory.

The release binaries aren't code-signed. On macOS, a browser download may have a quarantine
attribute that a script download doesn't. For a verified binary, the command to remove that
attribute is `xattr -d com.apple.quarantine haze`. On a managed Windows machine that blocks
unsigned downloads, check local policy before installing; a source build may be an option.

## Building from source

For a source build, [elan](https://github.com/leanprover/elan) installs the Lean version pinned
in the repository's `lean-toolchain` file on the first build.

To have the install script fetch and build the source on Linux or macOS:

```sh
HAZE_FROM_SOURCE=1 sh -c "$(curl -sSfL https://raw.githubusercontent.com/ritabratamaiti/haze-lang/main/install.sh)"
```

In PowerShell, set `$env:HAZE_FROM_SOURCE = "1"` and run the Windows install command above.
The script fetches the source, installs elan if needed, and builds the `haze` target with
`lake build`. Allow a few minutes for the first download and build. On a Unix platform
without a release binary, such as Linux on ARM, the script selects the source build automatically.

To build a checkout by hand:

```sh
git clone https://github.com/ritabratamaiti/haze-lang
cd haze-lang
lake build                              # the library, its theorems and the haze command
lake exe haze examples/payments_retry.hz
lake test                               # the test suite
```

Run the built checker from `.lake/build/bin/haze` (`haze.exe` on Windows).

## Docker

The image `ghcr.io/ritabratamaiti/haze-lang` contains the `haze` command and the examples. Mount
the directory with your models at `/work`:

```sh
docker run --rm -v "$PWD:/work" ghcr.io/ritabratamaiti/haze-lang model.hz
```

The image runs `haze` as its entry point. Put checker options after the image name, as in
`... haze-lang --json model.hz`.

## GitHub Actions

This GitHub Actions step installs Haze and checks the `.hz` files in `models/`. A rejected
declaration fails the step:

```yaml
- uses: ritabratamaiti/haze-lang@v0.1.0
  with:
    files: models/*.hz
```

[Haze in CI and scripts](CI.md) describes its inputs and other ways to use Haze in a pipeline.

## Without installing

- The [playground](https://haze-lang.pages.dev/play/) runs a WebAssembly build of Haze in your
  browser. It gives the same output as the native `haze`, but large models are slower there.
- The [notebook](https://colab.research.google.com/github/ritabratamaiti/haze-lang/blob/main/notebooks/try_haze.ipynb)
  runs on Google Colab or [Binder](https://mybinder.org/v2/gh/ritabratamaiti/haze-lang/main?labpath=notebooks%2Ftry_haze.ipynb).
  Its first cell installs Haze.
- [GitHub Codespaces](https://codespaces.new/ritabratamaiti/haze-lang) opens the repository in an
  editor with Haze installed.

## Editor support

Haze 0.1 doesn't include an editor extension. To highlight comments and common keywords,
select Lean as the language for `.hz` files in your editor.
