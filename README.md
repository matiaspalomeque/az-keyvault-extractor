# keyvault-extractor

CLI tool to extract secrets from Azure Key Vault and export them to a local `.env`-formatted file.

Built with [Bun](https://bun.sh) + TypeScript.

## Prerequisites

- [Bun](https://bun.sh) runtime
- An Azure Key Vault with Service Principal credentials (App ID, Secret, Tenant ID)

## Setup

```bash
bun install
cp .env.example .env.dev
# Fill in your Azure credentials in .env.dev
```

## Usage

```bash
# Extract all secrets
bun --env-file=.env.dev main.ts --all

# Extract specific secrets by name
bun --env-file=.env.dev main.ts SECRET_NAME_1 SECRET_NAME_2

# Custom output file
bun --env-file=.env.prod main.ts --all -o prod_secrets.txt

# Shortcut script
bun run dev    # .env.dev → exported_secrets_dev.txt
```

## Options

| Flag | Short | Description |
|------|-------|-------------|
| `--all` | `-a` | Extract all enabled secrets from the vault |
| `--output <file>` | `-o` | Output filename (default: `exported_secrets.txt`) |
| `--help` | `-h` | Show help message |

Positional arguments are treated as specific secret names to extract.

## Environment Variables

Create a `.env.*` file from the example:

| Variable | Description |
|----------|-------------|
| `KEYVAULT_NAME` | Azure Key Vault name |
| `KEYVAULT_APP_ID` | Service Principal Application ID |
| `KEYVAULT_APP_SECRET` | Service Principal Secret |
| `KEYVAULT_TENANT_ID` | Azure AD Tenant ID |

## Output Format

Secrets are exported in standard `.env` format:

```
SECRET_NAME=secret_value
ANOTHER_SECRET=another_value
```
