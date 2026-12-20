const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');

async function main() {
  const [source, reportFile] = process.argv.slice(2);
  if (!source || !reportFile) {
    throw new Error('Informe o diretório de backup e o caminho do relatório JSON.');
  }
  const backupPath = path.resolve(source);
  const reportPath = path.resolve(reportFile);
  const relativeReport = path.relative(backupPath, reportPath);
  if (!relativeReport.startsWith('..') && !path.isAbsolute(relativeReport)) {
    throw new Error('O relatório deve ficar fora do backup original.');
  }
  if (fs.existsSync(reportPath)) throw new Error('O relatório de destino já existe.');

  const runtime = fs.mkdtempSync(path.join(os.tmpdir(), 'chatinterno-recovery-verification-'));
  const started = Date.now();
  try {
    // O modo de avaliação impede servidor, jobs de retenção e tarefas agendadas.
    // As credenciais de produção não são necessárias para uma restauração local.
    process.env.CHAT_INTERNO_AI_EVAL = 'true';
    process.env.STORAGE_ROOT = runtime;
    process.env.SECRET_KEY = crypto.randomBytes(48).toString('base64url');
    process.env.VAPID_PUBLIC_KEY = '';
    process.env.VAPID_PRIVATE_KEY = '';
    global.fetch = async () => { throw new Error('Fetch desativado no ensaio de recuperação.'); };
    const app = require('../server-simple');
    const manifest = app.validarManifestoBackup(backupPath);
    app.restoreBackupFromDirectory(backupPath);

    let bytes = 0;
    for (const file of manifest.files) {
      const restored = path.join(runtime, ...file.caminho.split('/'));
      const hash = crypto.createHash('sha256');
      let size = 0;
      for await (const chunk of fs.createReadStream(restored)) {
        hash.update(chunk);
        size += chunk.length;
      }
      if (size !== Number(file.tamanho_bytes) || hash.digest('hex') !== file.sha256) {
        throw new Error('A restauração diverge do manifesto original.');
      }
      bytes += size;
    }
    // Reconfere o original para detectar alterações acidentais durante o ensaio.
    app.validarManifestoBackup(backupPath);
    const report = {
      verifiedAt: new Date().toISOString(),
      backupId: manifest.id,
      backupCreatedAt: manifest.criado_em,
      filesVerified: manifest.files.length,
      bytesVerified: bytes,
      elapsedMs: Date.now() - started,
      restoredUsers: app.db.usuarios.length,
      restoredGroups: app.db.grupos.length,
      restoredMessages: app.db.mensagens.length,
      restoredDeletedMessages: app.db.mensagens_apagadas.length,
      originalsRevalidated: true,
      applicationFetchDisabled: true,
      jobsDisabled: true,
      result: 'passed'
    };
    fs.mkdirSync(path.dirname(reportPath), { recursive: true });
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2), { flag: 'wx' });
    console.log(JSON.stringify(report));
  } finally {
    const relative = path.relative(os.tmpdir(), runtime);
    if (relative.startsWith('chatinterno-recovery-verification-') && !relative.includes(path.sep)) {
      fs.rmSync(runtime, { recursive: true, force: true });
    }
  }
}

main().catch(error => {
  console.error('Ensaio de recuperação falhou:', error.message);
  process.exitCode = 1;
});
