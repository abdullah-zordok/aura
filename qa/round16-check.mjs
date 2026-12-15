import {execSync} from "node:child_process"
const mode=process.argv[2]
if(!["edge","final"].includes(mode))throw Error("Specify edge or final")
const run=cmd=>execSync(cmd,{stdio:"inherit"})
process.env.AURA_ARCHIVE="keep"
if(mode==="final")run('node node_modules/prettier/bin/prettier.cjs --write '+["main.ts","style.css","reflection.ts","qa/reflection.mjs","qa/domain.test.mjs","qa/smoke.mjs"].map(f=>'"'+process.cwd()+'/'+f+'"').join(" "))
run("npm.cmd test")
run("npm.cmd run build")
run("node qa/reflection.mjs "+mode)
if(mode==="final")run("npm.cmd run smoke")






