{
  description = "Design-system package generator development environment";

  inputs = {
    nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";
    flake-utils.url = "github:numtide/flake-utils";
  };

  outputs =
    { nixpkgs, flake-utils, ... }:
    flake-utils.lib.eachDefaultSystem (
      system:
      let
        pkgs = import nixpkgs { inherit system; };

        nodejs = pkgs.nodejs_24;
      in
      {
        devShells.default = pkgs.mkShell {
          packages = with pkgs; [
            nodejs
            corepack

            git
            jq
            just
          ];

          shellHook = ''
            corepack enable --install-directory "$PWD/.nix-bin" >/dev/null 2>&1 || true
            export PATH="$PWD/.nix-bin:$PATH"

            echo "Node: $(node --version)"
            echo "pnpm: $(pnpm --version 2>/dev/null || echo 'available after packageManager is set')"
          '';
        };
      }
    );
}
