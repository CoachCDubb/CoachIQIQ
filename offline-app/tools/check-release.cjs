// Only the static app shell may go into the Pages artifact.
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const dist=path.resolve(__dirname,'../dist');
const read=file=>fs.readFileSync(path.join(dist,file),'utf8');
const files=[
 'alerts.js','boards.js','board-ui.js','board-data.js','best-five.js','outside.js','app.js','basketball.js','analytics.js','analytics-style.js','program.js','recap.js','recap-view.js','season.js','season-intel.js','season-design.js','build.json','court.js','credit.js','db.js',
 'drill-db.js','drill-ui.js','drills.js','engine.js','help-content.js','help-ui.js',
 'icon-192.png','icon-512.png','icon.svg','index.html','insights.js','manifest.webmanifest',
 'model.js','objective-ui.js','objectives.js','prepare.js','print.js','style.css','sw.js'
];
assert.deepEqual(fs.readdirSync(dist).sort(),files.slice().sort(),'Unexpected files in Pages build');
for(const file of files){
 const stat=fs.lstatSync(path.join(dist,file));
 assert.ok(stat.isFile()&&stat.size>0,'Invalid static asset '+file);
}
const {version}=JSON.parse(read('build.json'));
assert.match(version,/^\d+(\.\d+){3}$/);
assert.ok(read('index.html').includes('name="coachiq-offline-build" content="'+version+'"'));
for(const file of ['model.js','sw.js'])assert.ok(read(file).includes("VERSION='"+version+"'"),file+' version mismatch');
for(const file of ['prepare.js','sw.js']){
 const assets=read(file).match(/const ASSETS=(\[.*?\]);/)[1];
 const paths=JSON.parse(assets.replaceAll("'",'"'));
 assert.deepEqual(paths.sort(),['./',...files.filter(f=>f!=='sw.js').map(f=>'./'+f)].sort(),file+' offline manifest incomplete');
}

// A rename must still launch the existing installation and its saved games.
const installation=JSON.parse(read('manifest.webmanifest'));
assert.equal(installation.short_name,'CoachSense');
assert.equal(installation.id,'./');
assert.equal(installation.start_url,'./');
assert.ok(read('index.html').includes('<title>'+installation.name+'</title>'));
assert.ok(read('db.js').includes("'coachiq-gameday-v1'"));
for(const icon of installation.icons){
 const png=fs.readFileSync(path.join(dist,icon.src));
 assert.equal(png.toString('ascii',1,4),'PNG');
 assert.equal(png.readUInt32BE(16)+'x'+png.readUInt32BE(20),icon.sizes);
}
console.log('GameDay '+version+' release files, installation, versions and both offline lists verified');
