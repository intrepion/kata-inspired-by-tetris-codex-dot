const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const assert=require('node:assert/strict');
const cp=require('node:child_process');
const ts=require('typescript');
const {createInstrumenter}=require('istanbul-lib-instrument');
const {createCoverageMap}=require('istanbul-lib-coverage');
const root=process.argv[2]??path.resolve(__dirname,'../..');
const temp=fs.realpathSync(os.tmpdir());
const work=fs.mkdtempSync(path.join(temp,'stacklight-coverage-'));
try {
 const instrumenter=createInstrumenter({esModules:false,parserPlugins:['typescript'],coverageGlobalScope:'globalThis',coverageGlobalScopeFunc:false});
 const source=fs.readFileSync(path.join(root,'game.ts'),'utf8');
 const injected=instrumenter.instrumentSync(source,'game.ts');
 const zero=instrumenter.lastFileCoverage();
 const result=ts.transpileModule(injected,{fileName:'game.ts',reportDiagnostics:true,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}});
 assert.ok(!result.diagnostics.some(d=>d.category===ts.DiagnosticCategory.Error));
 const emit=(n,s)=>fs.writeFileSync(path.join(work,n),s);
 emit('game.js',result.outputText);fs.mkdirSync(path.join(work,'tests'));
 emit('tests/game.test.js',fs.readFileSync(path.join(root,'tests/game.test.js'),'utf8')+
   "\nrequire('node:fs').writeFileSync('mechanics.json',JSON.stringify(globalThis.__coverage__));\n");
 const fixture=fs.readFileSync(path.join(__dirname,'ui-coverage.test.cjs'),'utf8');
 assert.ok(fixture.includes('vm.runInNewContext(code,{document'));
 emit('ui-coverage.test.cjs',fixture.replace('const code=','const hits={};const code=').replace('vm.runInNewContext(code,{document','vm.runInNewContext(code,{__coverage__:hits,document').replace("assert.equal(typeof frame,'function');","assert.equal(typeof frame,'function');fs.writeFileSync('ui.json',JSON.stringify(hits));"));
 cp.execFileSync(process.execPath,['--test','tests/game.test.js','ui-coverage.test.cjs'],{cwd:work,stdio:'inherit'});
 const map=createCoverageMap({'game.ts':zero});
 for(const f of ['mechanics.json','ui.json']){
   const hit=JSON.parse(fs.readFileSync(path.join(work,f),'utf8'));
   assert.deepEqual(Object.keys(hit),['game.ts']);
   const serialized=JSON.parse(JSON.stringify(zero));
   for(const k of ['statementMap','fnMap','branchMap'])assert.deepEqual(hit['game.ts'][k],serialized[k]);
   map.merge(hit);
 }
 const c=map.fileCoverageFor('game.ts');
 const report={totals:c.toSummary().toJSON(),uncoveredLines:c.getUncoveredLines(),branches:c.data.branchMap,branchHits:c.data.b};
 fs.writeFileSync(path.join(__dirname,'coverage-report.json'),JSON.stringify(report,null,2)+'\n');
 console.log('AUTHORED',JSON.stringify(report.totals),JSON.stringify(report.uncoveredLines));
}finally{
 const safe=fs.realpathSync(work);
 assert.ok(safe===work&&path.dirname(safe)===temp&&path.basename(safe).startsWith('stacklight-coverage-'));
 fs.rmSync(safe,{recursive:true,force:true});
}
