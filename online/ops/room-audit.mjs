// Offline only. The operator supplies a frozen source and a private output parent.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';

const roomName=/^[a-f0-9]{32}\.json$/;
const MiB=1024*1024, ttl=14*86400_000;
const digest=data=>createHash('sha256').update(data).digest('hex');
function check(ok){if(!ok)throw Error('Invalid archive, unsafe path or failed integrity check');}

function read(file){
  const stat=fs.lstatSync(file);
  check(stat.isFile()&&stat.size<=2*MiB);
  return fs.readFileSync(file);
}

function audit(source){
  const now=Date.now(), files=[];
  let savedRooms=0,bytes=0,invalid=0,skippedLinks=0,candidateBytes=0;
  for(const name of fs.readdirSync(source).sort()){
    if(!roomName.test(name))continue;
    const file=path.join(source,name),stat=fs.lstatSync(file);
    if(!stat.isFile()){skippedLinks++;continue;}
    savedRooms++;bytes+=stat.size;
    if(stat.size>2*MiB){invalid++;continue;}
    const data=read(file);
    let room;
    try{room=JSON.parse(data);}catch{invalid++;continue;}
    if(room?.id!==name.slice(0,-5)||!Number.isSafeInteger(room.updated)||room.updated<=0||
       !Array.isArray(room.seats)||room.seats.length<2||room.seats.length>5||
       !['playing','finished'].includes(room.session?.state?.phase)){invalid++;continue;}
    if(now-room.updated<ttl)continue;
    files.push({name,sha256:digest(data)});
    candidateBytes+=data.length;
  }
  return {files,report:{savedRooms,bytes,invalid,skippedLinks,candidateBytes,expired:files.length,
    remainingFiles:Math.max(0,500-savedRooms),remainingCreationBytes:Math.max(0,224*MiB-bytes)}};
}

function verify(source,files,output){
  check(Array.isArray(files)&&files.length>0);
  const seen=new Set();
  for(const {name,sha256} of files){
    check(typeof name==='string'&&roomName.test(name)&&!seen.has(name));
    seen.add(name);
    const data=read(path.join(source,name));
    check(digest(data)===sha256);
    if(output){
      const dest=path.join(output,name);
      fs.writeFileSync(dest,data,{flag:'wx',mode:0o600,flush:true});
      check(digest(read(dest))===sha256);
    }
  }
}

function main([input,mode,parent,pin,...extra]){
  check(input&&!extra.length);
  const source=fs.realpathSync(input);
  let manifest,files;
  if(mode==='--restore'||mode==='--verify'){
    if(mode==='--verify'){check(!pin);pin=parent;parent=null;}
    manifest=read(path.join(source,'manifest.json'));
    check(digest(manifest)===pin);
    const parsed=JSON.parse(manifest);
    check(parsed.version===1);
    files=parsed.files;
    verify(source,files);
    if(mode==='--verify')return {verified:files.length};
  }else{
    check(!mode||mode==='--archive'&&!pin);
    const result=audit(source);
    if(!mode)return result.report;
    files=result.files;
    check(files.length>0);
    manifest=Buffer.from(JSON.stringify({version:1,files}));
    check(manifest.length<=2*MiB);
  }
  const root=fs.realpathSync(parent);
  check(root!==source&&!root.startsWith(source+path.sep));
  const stage=fs.mkdtempSync(path.join(root,'.partial-'));
  const dest=path.join(root,mode.slice(2)+'-'+path.basename(stage).slice(9));
  verify(source,files,stage);
  if(mode==='--archive'){
    fs.writeFileSync(path.join(stage,'manifest.json'),manifest,{flag:'wx',mode:0o600,flush:true});
    check(digest(read(path.join(stage,'manifest.json')))===digest(manifest));
  }
  check(!fs.existsSync(dest));
  fs.renameSync(stage,dest);
  return {directory:dest,count:files.length,manifestSha256:digest(manifest)};
}
try{console.log(JSON.stringify(main(process.argv.slice(2))));}
catch{console.error('Audit failed. Check paths, arguments and integrity. Ignore any .partial-* directory.');process.exitCode=1;}
