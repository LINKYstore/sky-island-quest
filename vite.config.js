import { defineConfig } from 'vite';
import { levelDialoguePlugin } from './scripts/levelDialoguePlugin.js';

export default defineConfig({
  plugins:[levelDialoguePlugin()],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'three-core', test: /[\\/]three[\\/]build[\\/]three\.core\.js$/ },
            { name: 'three-renderer', test: /[\\/]three[\\/]build[\\/]three\.module\.js$/ },
          ],
        },
      },
    },
  },
});
