import { checkAllLinks } from './checker';
import { showResults } from './ui';

async function main() {
  try {
    const results = await checkAllLinks();
    showResults(results);
  } catch (error) {
    console.error('[link-checker] ERROR', error);
  }
}

main();
