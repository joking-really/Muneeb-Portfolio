import {info,mail} from './ui.mjs'
// Short, independently shareable collections for outreach.
export const briefs=[
 {
  route:'/hiring/',label:'Hiring teams',title:'Engineering experience',headline:'AI & full-stack engineering',
  description:'I build Windows software in Rust and Tauri, web platforms in TypeScript and Node.js, and AI workflows that connect the two. I’m based in Lahore and open to remote roles and internships.',
  primary:['Résumé PDF','/Muneeb-Ur-Rehman.pdf'],secondary:['Discuss a role',mail('Engineering opportunity')],
  heading:'What to review',
  detail:'Start with the GuideLens demo for a desktop interaction, then look at the PTUT platform for an example of software used across a university. TaxFlow shows how I test accounting rules, and SITED shows how I separate access for authors and reviewers.',
  extra:['Experience and education','/about/'],projects:[4,2,5,3]
 },
 {
  route:'/business/',label:'Business owners',title:'Business automation',headline:'Software for daily operations',
  description:'I co-founded Axovion to help teams manage the work between a customer inquiry and a completed order. That includes WhatsApp follow-up, appointment booking, invoice processing and dispatch.',
  primary:['Discuss your workflow',mail('Automation project')],secondary:['Visit Axovion',info.studio],
  heading:'Where I’d start',
  detail:'Choose a recurring task and show me the last time it went wrong. We can trace where information changed hands, decide what a person still needs to approve and build a small version to test against real cases.',
  extra:['See a working automation suite','/work/n8n-automation-suite/'],projects:[8,13,6,14]
 },
 {
  route:'/ventures/',label:'Investors & partners',title:'Product development & partnerships',headline:'GuideLens for Windows',
  description:'GuideLens helps people navigate unfamiliar desktop software. It reads the current screen and points to the next control, so a user can follow instructions without switching to a chat window.',
  primary:['Watch the demo',info.demo],secondary:['Discuss a pilot',mail('GuideLens pilot or funding discussion')],
  heading:'What I want to test next',
  detail:'GuideLens is in development. For a pilot, I’d compare time to complete a task with and without guidance, measure how often the spotlight lands on the right control and record where people still need help. I’m interested in teams willing to test this in training or support.',
  extra:['Review the public repository','https://github.com/joking-really/GuideLens'],projects:[4,15,22,20]
 },
 {
  route:'/education/',label:'Universities',title:'University software & workshops',headline:'Applied AI in education',
  description:'I help build university systems at PTUT and teach practical AI skills. My work spans course enrollment, student project reviews, research submissions and workshops for university officers.',
  primary:['Request a workshop',mail('Applied AI workshop')],secondary:['Visit ASTC','https://astc.ptut.edu.pk'],
  heading:'Inside a workshop',
  detail:'Participants bring a real task, write down the expected result and decide which data they can use. We turn the task into a small working prototype, test it against the requirements and identify the decisions that still need a person.',
  extra:['Read about my teaching','/about/'],projects:[1,2,3,21]
 }
]
