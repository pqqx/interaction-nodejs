process.chdir(__dirname);
global.__maindir = __dirname;

const fs = require("fs");
const path = require("path");
const { Client, Collection, GatewayIntentBits, MessageFlags, Events, DiscordAPIError, REST, Routes, SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, PermissionsBitField, ButtonStyle, EmbedBuilder } = require('discord.js');
const { ProxyAgent } = require('undici');

const filepath = path.join(__maindir, "server.json");
let json = {};
if (fs.existsSync(filepath)) {
    try {
        json = JSON.parse(fs.readFileSync(filepath, "utf-8"));
    } catch (e) {
        console.error(`server.jsonの読み込みに失敗: ${e.message}`);
    }
}
global.server = { name: json.name ?? null, application_name: json.application_name ?? "YOUR_BOT_NAME", loger: true }
require('dotenv').config({ quiet: true });

if (!process.env.DISCORD_TOKEN) { console.error("DISCORD_TOKENの設定なし"); process.exit(1); }
process.env.DISCORD_CLIENT_ID = Buffer.from(process.env.DISCORD_TOKEN.split(".")[0], "base64").toString();

const logDir = path.join(__maindir, ".data", "log");
if (!fs.existsSync(logDir)) fs.mkdirSync(logDir, { recursive: true });
const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

function log(msg) { const now = new Date(); const dateStr = now.toLocaleDateString('ja-JP').replace(/\//g, '-'); const ttr = now.toLocaleTimeString('ja-JP'); const logc = `[${dateStr} ${ttr}] ${msg}\n`; const logf = path.join(logDir, `${dateStr}.txt`); try { console.log(`\x1b[94m[${dateStr} ${ttr}]\x1b[0m ${msg}`); fs.appendFileSync(logf, logc, 'utf-8'); } catch (e) {} }
global.log = log;

process.on('uncaughtException', (error, origin) => {
  log(`[ERROR] ${origin}: ${error.stack || error.message}`);
});
process.on('unhandledRejection', (reason, promise) => {
  const error = reason instanceof Error ? reason : new Error(String(reason));
  log(`[ERROR] unhandledRejection: ${error.stack || error.message}`);
});

let proxies = [];
let proxyIndex = 0;
const proxyPath = path.join(__maindir, "proxies.txt");
if (fs.existsSync(proxyPath)) {
    proxies = fs.readFileSync(proxyPath, "utf-8").replace(/\r/g, "").split("\n").filter(l => l.trim() !== "");
    const socks = proxies.filter(l => l.trim().toLowerCase().startsWith("socks"));
    if (socks.length > 0) {
        log(`[WARN] SOCKS形式のプロキシは未対応のため除外しました (${socks.length}行)`);
        proxies = proxies.filter(l => !l.trim().toLowerCase().startsWith("socks"));
    }
}

function getProxyAgent() {
    if (proxies.length === 0) return null;
    const raw = proxies[proxyIndex].trim();

    if (raw.startsWith("http://") || raw.startsWith("https://")) {
        return new ProxyAgent({ uri: raw, connect: { timeout: 5000 } });
    }

    const parts = raw.split(':');
    if (parts.length === 4) {
        const [host, port, user, pass] = parts;
        const cred = `${encodeURIComponent(user)}:${encodeURIComponent(pass)}`;
        return new ProxyAgent({ uri: `http://${cred}@${host}:${port}`, connect: { timeout: 5000 } });
    }

    return new ProxyAgent({ uri: `http://${raw}`, connect: { timeout: 5000 } });
}

function rotateProxy() {
    if (proxies.length <= 1) return;
    proxyIndex = (proxyIndex + 1) % proxies.length;
}

const m = new Client({ intents: [GatewayIntentBits.Guilds] });
const cmdcollection = new Collection();
const c = [];
const cmd = {
    data: new SlashCommandBuilder()
        .setName('spam')
        .setDescription('スパムを実行'),

    async execute(interaction) {
        if (!interaction.inGuild() || !interaction.member) { return interaction.reply({ content: 'このコマンドはサーバー内でのみ使用できます', flags: MessageFlags.Ephemeral }); }

        let memberPermissions;
        if (typeof interaction.member.permissions === 'string') {
            memberPermissions = new PermissionsBitField(BigInt(interaction.member.permissions));
        } else {
            memberPermissions = interaction.member.permissions;
        }

        const externalAppsFlag = PermissionsBitField.Flags.UseExternalApps;
        if (!externalAppsFlag) {
            const v = new EmbedBuilder()
                .setTitle('権限チェック失敗')
                .setDescription('discord.jsが古くUseExternalApps権限を検証できません。discord.jsを最新版に更新してください。')
                .setColor(0xFF0000);
            return interaction.reply({ embeds: [v], flags: MessageFlags.Ephemeral });
        }
        if (!memberPermissions.has(externalAppsFlag)) {
            const v = new EmbedBuilder()
                .setTitle('権限がありません...')
                .setDescription('Use External Apps権限がありません...')
                .setColor(0xFF0000);
            return interaction.reply({ embeds: [v], flags: MessageFlags.Ephemeral });
        }

        const t = 5;
        const d = 0;

        const msgpath = path.join(__dirname, 'message.txt');
        if (!fs.existsSync(msgpath)) {
            return interaction.reply({ content: 'File Read Error: message.txt', flags: MessageFlags.Ephemeral });
        }

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId(`start:${t}:${d}`)
                .setLabel('実行')
                .setStyle(ButtonStyle.Danger)
        );

        return interaction.reply({
            content: "ボタンを押してスパムを開始",
            components: [row],
            flags: MessageFlags.Ephemeral
        });
    }
};

c.push(cmd.data.toJSON());
cmdcollection.set(cmd.data.name, cmd);

(async () => {
    try {
        const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN);
        log('コマンド登録開始');
        await rest.put(Routes.applicationCommands(process.env.DISCORD_CLIENT_ID), { body: c });
        log('登録完了');
        await m.login(process.env.DISCORD_TOKEN);
    } catch (error) {
        log(`エラー: ${error.message}`);
        console.error(error);
    }
})();

m.once(Events.ClientReady, (c) => {
  log(`Logged in as ${c.user.tag}.`);
});

m.on(Events.InteractionCreate, async interaction => {
  if (interaction.isCommand()) {
    const command = cmdcollection.get(interaction.commandName);
    if (!command) return;

    log(`${interaction.user.tag} triggered /${interaction.commandName}.`);

    try {
      await command.execute(interaction);
    } catch (error) {
      console.error(error);
      const errorMessage = { content: 'エラー', flags: MessageFlags.Ephemeral };
      if (interaction.replied || interaction.deferred) await interaction.followUp(errorMessage).catch(()=>{});
      else await interaction.reply(errorMessage).catch(()=>{});
    }
  }
  else if (interaction.isButton()) {
    if (!interaction.customId.startsWith("start:")) return;

    try {
        const [, tStr, dStr] = interaction.customId.split(':');
        const t = Number(tStr);
        const d = Number(dStr);

        const msgpath = path.join(__dirname, 'message.txt');
        if (!fs.existsSync(msgpath)) {
            return interaction.reply({ content: 'message.txt Read Error', flags: MessageFlags.Ephemeral });
        }
        const fileContent = fs.readFileSync(msgpath, 'utf-8');

        try {
            await interaction.reply({
                content: fileContent,
                allowedMentions: { parse: ["everyone", "roles", "users"] }
            });
        } catch (e) {
            log(`[ERROR] Reply failed: ${e.message}`);
            return;
        }

        const reply_data = {
            content: fileContent,
            allowed_mentions: { parse: ["everyone", "roles", "users"] }
        };

        const runTask = async () => {
            const MAX_ATTEMPTS = 30;
            for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
                let agent = null;
                const proxyUsed = proxies.length > 0 ? proxies[proxyIndex] : "なし";
                try {
                    agent = getProxyAgent();
                    const currentRest = new REST({ version: '10' });
                    if (agent) currentRest.setAgent(agent);
                    currentRest.setToken(process.env.DISCORD_TOKEN);

                    const start = Date.now();
                    await currentRest.post(Routes.webhook(process.env.DISCORD_CLIENT_ID, interaction.token), {
                        body: reply_data,
                        auth: false
                    });
                    log(`RESPONSE: ${Date.now() - start}MS - PROXY: ${proxyUsed}`);
                    return;
                } catch (e) {
                    log(`[ERROR] PROXY: ${proxyUsed} - ${e.code || e.message}`);

                    // 40094: followup上限 / 50027: トークン失効 / 401,403,404: これ以上送信できない
                    if (e instanceof DiscordAPIError && (e.code === 40094 || e.code === 50027 || e.status === 401 || e.status === 403 || e.status === 404)) return;

                    if (proxies.length > 0) rotateProxy();
                    await sleep(500);
                } finally {
                    if (agent) agent.close().catch(() => {});
                }
            }
            log(`[ERROR] 最大リトライ回数(${MAX_ATTEMPTS})に到達したため送信を中断`);
        };

        for (let i = 0; i < t; i++) {
            if (d > 0 && i > 0) await sleep(d * 1000);
            await runTask();
        }
    } catch (e) {
        log(`[ERROR] Button handler: ${e.stack || e.message}`);
        const errorMessage = { content: 'エラー', flags: MessageFlags.Ephemeral };
        if (interaction.replied || interaction.deferred) await interaction.followUp(errorMessage).catch(() => {});
        else await interaction.reply(errorMessage).catch(() => {});
    }
  }
});
