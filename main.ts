import { SecretClient } from "@azure/keyvault-secrets";
import { ClientSecretCredential } from "@azure/identity";
import { parseArgs } from "node:util";

interface KeyVaultConfig {
  name: string;
  appId: string;
  appSecret: string;
  tenantId: string;
}

const bold = (s: string) => `\x1b[1m${s}\x1b[0m`;
const dim = (s: string) => `\x1b[2m${s}\x1b[0m`;
const green = (s: string) => `\x1b[32m${s}\x1b[0m`;
const red = (s: string) => `\x1b[31m${s}\x1b[0m`;
const yellow = (s: string) => `\x1b[33m${s}\x1b[0m`;
const cyan = (s: string) => `\x1b[36m${s}\x1b[0m`;

const ico = { ok: "✔", err: "✖", warn: "⚠", key: "🔑", file: "📄", skip: "⏭" };

function showHelp(): void {
  console.log(`
${bold("keyvault-extractor")} — Extract secrets from Azure Key Vault

${bold("Usage:")}
  bun --env-file=.env.dev main.ts [options] [secret names...]

${bold("Options:")}
  -a, --all            Extract all enabled secrets
  -o, --output <file>  Output filename ${dim("(default: exported_secrets.txt)")}
  -h, --help           Show this help message

${bold("Examples:")}
  bun --env-file=.env.dev main.ts --all
  bun --env-file=.env.dev main.ts SECRET_1 SECRET_2
  bun --env-file=.env.prod main.ts --all -o prod_secrets.txt

${bold("Shortcuts:")}
  bun run dev          ${dim("# .env.dev, all secrets")}
  bun run uat          ${dim("# .env.uat, all secrets")}
  bun run prod         ${dim("# .env.prod, all secrets")}
`);
}

function parseCli() {
  const { values, positionals } = parseArgs({
    args: Bun.argv.slice(2),
    options: {
      all: { type: "boolean", short: "a", default: false },
      output: { type: "string", short: "o", default: "exported_secrets.txt" },
      help: { type: "boolean", short: "h", default: false },
    },
    allowPositionals: true,
    strict: true,
  });

  if (values.help || (positionals.length === 0 && !values.all)) {
    showHelp();
    process.exit(values.help ? 0 : 1);
  }

  if (values.all && positionals.length > 0) {
    console.log(`${yellow(ico.warn)} --all provided — ignoring individual secret names`);
  }

  return {
    all: values.all!,
    output: values.output!,
    secretNames: positionals,
  };
}


function getConfig(): KeyVaultConfig {
  const required = [
    "KEYVAULT_NAME",
    "KEYVAULT_APP_ID",
    "KEYVAULT_APP_SECRET",
    "KEYVAULT_TENANT_ID",
  ] as const;

  const missing = required.filter((k) => !process.env[k]);
  if (missing.length > 0) {
    console.error(
      `\n${red(ico.err)} Missing environment variables: ${bold(missing.join(", "))}` +
        `\n  Make sure you pass ${cyan("--env-file=.env.dev")} to bun.\n`,
    );
    process.exit(1);
  }

  return {
    name: process.env.KEYVAULT_NAME!,
    appId: process.env.KEYVAULT_APP_ID!,
    appSecret: process.env.KEYVAULT_APP_SECRET!,
    tenantId: process.env.KEYVAULT_TENANT_ID!,
  };
}

class AzureKeyVaultManager {
  private client: SecretClient;

  constructor(config: KeyVaultConfig) {
    const credential = new ClientSecretCredential(
      config.tenantId,
      config.appId,
      config.appSecret,
    );
    this.client = new SecretClient(
      `https://${config.name}.vault.azure.net`,
      credential,
    );
  }

  async getSecret(name: string): Promise<string> {
    const secret = await this.client.getSecret(name);
    if (secret.value === undefined) throw new Error(`Secret "${name}" has no value`);
    return secret.value;
  }

  async getAllSecrets(): Promise<Record<string, string>> {
    const secrets: Record<string, string> = {};
    for await (const prop of this.client.listPropertiesOfSecrets()) {
      if (prop.enabled) {
        console.log(`  ${dim(ico.key)} Fetching ${cyan(prop.name)}`);
        secrets[prop.name] = await this.getSecret(prop.name);
      } else {
        console.log(`  ${yellow(ico.skip)} Skipping disabled: ${dim(prop.name)}`);
      }
    }
    return secrets;
  }

  async getSecrets(names: string[]): Promise<Record<string, string>> {
    const secrets: Record<string, string> = {};
    for (const name of names) {
      console.log(`  ${dim(ico.key)} Fetching ${cyan(name)}`);
      secrets[name] = await this.getSecret(name);
    }
    return secrets;
  }
}

async function exportSecrets(
  secrets: Record<string, string>,
  outputPath: string,
): Promise<void> {
  const content =
    Object.entries(secrets)
      .map(([key, value]) => `${key}=${value}`)
      .join("\n") + "\n";
  await Bun.write(outputPath, content);
}

async function main(): Promise<void> {
  const cli = parseCli();
  const config = getConfig();
  const manager = new AzureKeyVaultManager(config);

  console.log(`\n${ico.key} ${bold("keyvault-extractor")}\n`);

  const secrets = cli.all
    ? await manager.getAllSecrets()
    : await manager.getSecrets(cli.secretNames);

  const count = Object.keys(secrets).length;
  await exportSecrets(secrets, cli.output);

  console.log(
    `\n${green(ico.ok)} ${bold(String(count))} secret${count !== 1 ? "s" : ""} exported to ${cyan(cli.output)} ${ico.file}\n`,
  );
}

main().catch((err) => {
  console.error(`\n${red(ico.err)} ${err.message}\n`);
  process.exit(1);
});
