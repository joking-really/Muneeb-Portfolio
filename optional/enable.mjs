import {mkdirSync,copyFileSync,constants} from 'node:fs'
mkdirSync('api',{recursive:true})
copyFileSync('optional/chat.mjs','api/chat.mjs',constants.COPYFILE_EXCL)
console.log('Commit api/chat.mjs and set GROQ_API_KEY or COHERE_API_KEY on Vercel. Redeploy to enable provider answers.')
