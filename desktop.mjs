// Entry point for the Windows single-file application.
import { readFile } from 'node:fs/promises';
import { createInterface } from 'node:readline/promises';

try {
  if (process.argv.includes('--version')) {
    const pkg = JSON.parse(await readFile(new URL('./package.json',import.meta.url),'utf8'));
    console.log('BG3 Companion ' + pkg.version + ' | Node.js ' + process.version + ' | ' + process.arch);
  } else if (process.argv.includes('--licenses')) {
    for (const name of ['LICENSE','NOTICE.md','NODE-LICENSE.txt'])
      console.log(await readFile(new URL('./'+name,import.meta.url),'utf8'));
  } else {
    await import('./server.mjs');
  }
} catch (error) {
  console.error('旅团手记未能启动。请检查端口、运行权限和可选的 BG3-Companion.config.json。');
  console.error(error.message);
  process.exitCode = 1;
  if (process.stdin.isTTY) {
    const prompt = createInterface({input:process.stdin,output:process.stdout});
    try { await prompt.question('按回车键关闭窗口。'); } finally { prompt.close(); }
  }
}
