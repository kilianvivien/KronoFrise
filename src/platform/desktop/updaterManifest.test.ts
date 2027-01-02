import { describe, expect, it } from 'vitest';
import { manifest } from '../../../scripts/updater-manifest';

const installers = ['KronoFrise.app.tar.gz', 'KronoFrise_0.2.0_x64-setup.exe', 'KronoFrise_0.2.0_amd64.AppImage', 'KronoFrise_0.2.0_amd64.deb', 'KronoFrise-0.2.0-1.x86_64.rpm'];
const files = [...installers, ...installers.map((file) => `${file}.sig`), 'KronoFrise_0.2.0_universal.dmg'];
const make = (list: readonly string[]) => manifest(list, (file) => `signature de ${file}\n`, '0.2.0', 'moi/frise', new Date(0));

describe('latest.json', () => {
  it('donne à chaque système son fichier et la signature qui va avec', () => {
    const { version, platforms } = make(files);
    expect(version).toBe('0.2.0');
    expect(Object.keys(platforms).sort()).toEqual(['darwin-aarch64', 'darwin-x86_64', 'linux-x86_64-appimage', 'linux-x86_64-deb', 'linux-x86_64-rpm', 'windows-x86_64']);
    expect(platforms['windows-x86_64']).toEqual({
      url: 'https://github.com/moi/frise/releases/download/v0.2.0/KronoFrise_0.2.0_x64-setup.exe',
      signature: 'signature de KronoFrise_0.2.0_x64-setup.exe.sig',
    });
  });

  it('refuse une publication incomplète', () => {
    expect(() => make(files.filter((file) => file !== 'KronoFrise.app.tar.gz.sig'))).toThrow('Signature absente');
    expect(() => make(files.filter((file) => !file.includes('.deb')))).toThrow('.deb');
  });
});
