const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

class JsonPersistence {
  constructor(directory) {
    this.directory = directory;
    this.generation = 0;
    this.revisions = new Map();
    this.expectedTypes = new Map();
    this.integrityError = null;
  }

  invalidate() {
    this.generation += 1;
  }

  integrityFailure(name, category) {
    const error = new Error(`Dados preservados: não foi possível carregar ${path.basename(name)} (${category}). Recupere o arquivo antes de reiniciar.`);
    error.code = 'DATA_INTEGRITY_ERROR';
    error.fileName = path.basename(name);
    this.integrityError = error;
    return error;
  }

  validate(name, value, defaultValue) {
    const expected = Array.isArray(defaultValue) ? 'array' : 'object';
    const valid = expected === 'array' ? Array.isArray(value) : value !== null && typeof value === 'object' && !Array.isArray(value);
    if (!valid) throw this.integrityFailure(name, 'formato inválido');
    this.expectedTypes.set(name, expected);
    return value;
  }

  read(name, defaultValue) {
    let text;
    try {
      text = fs.readFileSync(path.join(this.directory, name), 'utf8');
    } catch (error) {
      if (error.code === 'ENOENT') return { missing: true, value: this.validate(name, defaultValue, defaultValue) };
      throw this.integrityFailure(name, 'falha de leitura');
    }
    let value;
    try {
      value = JSON.parse(text);
    } catch {
      throw this.integrityFailure(name, 'JSON inválido');
    }
    return { missing: false, value: this.validate(name, value, defaultValue) };
  }

  prepareWrite(name, data) {
    if (this.integrityError) throw this.integrityError;
    const expected = this.expectedTypes.get(name);
    if (expected) this.validate(name, data, expected === 'array' ? [] : {});
    const revision = (this.revisions.get(name) || 0) + 1;
    this.revisions.set(name, revision);
    const destination = path.join(this.directory, name);
    return {
      destination,
      temporary: `${destination}.tmp-${process.pid}-${crypto.randomBytes(8).toString('hex')}`,
      bytes: JSON.stringify(data, null, 2),
      generation: this.generation,
      revision
    };
  }

  writeSync(name, data) {
    const write = this.prepareWrite(name, data);
    let descriptor;
    try {
      descriptor = fs.openSync(write.temporary, 'wx');
      fs.writeFileSync(descriptor, write.bytes);
      fs.fsyncSync(descriptor);
      fs.closeSync(descriptor);
      descriptor = undefined;
      fs.renameSync(write.temporary, write.destination);
    } finally {
      if (descriptor !== undefined) fs.closeSync(descriptor);
      try { fs.unlinkSync(write.temporary); } catch (error) { if (error.code !== 'ENOENT') throw error; }
    }
  }

  async writeAsync(name, data) {
    const write = this.prepareWrite(name, data);
    let descriptor;
    try {
      descriptor = await fs.promises.open(write.temporary, 'wx');
      await descriptor.writeFile(write.bytes);
      await descriptor.sync();
      await descriptor.close();
      descriptor = undefined;
      // Nenhum await entre a verificação e o rename: flush/reload não podem
      // intercalar e uma gravação antiga nunca substitui uma revisão mais nova.
      if (write.generation !== this.generation || write.revision !== this.revisions.get(name)) return false;
      if (this.integrityError) throw this.integrityError;
      fs.renameSync(write.temporary, write.destination);
      return true;
    } catch (error) {
      if (write.generation !== this.generation) return false;
      throw error;
    } finally {
      if (descriptor) await descriptor.close();
      try { await fs.promises.unlink(write.temporary); } catch (error) { if (error.code !== 'ENOENT') throw error; }
    }
  }
}

module.exports = { JsonPersistence };
