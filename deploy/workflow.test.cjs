const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');

const workflowPath = path.join(__dirname, '..', '.github', 'workflows', 'build-msi.yml');

test('manual MSI workflow allocates and records version before Windows build and release', async () => {
  const workflow = await fs.readFile(workflowPath, 'utf8');
  const jobs = workflow.slice(workflow.indexOf('\njobs:'));
  assert.match(workflow, /workflow_dispatch:/);
  assert.match(workflow, /migration_vm_accepted:[\s\S]*?type: boolean[\s\S]*?default: false/);
  assert.match(workflow, /publish:\s*\n\s+if: inputs\.migration_vm_accepted == true/);
  assert.doesNotMatch(workflow, /^\s+(?:push|pull_request):/m);
  assert.match(workflow, /if: github\.ref == 'refs\/heads\/main'/);
  assert.match(workflow, /runs-on: windows-2022/);
  assert.match(workflow, /choco install wixtoolset --yes --no-progress/);
  assert.doesNotMatch(workflow, /choco install wixtoolset --version=/);
  assert.match(workflow, /version-ledger\.cjs/);
  assert.match(workflow, /git push origin HEAD:main/);
  assert.match(workflow, /commit_sha: \$\{\{ steps\.commit-ledger\.outputs\.commit_sha \}\}/);
  assert.match(workflow, /echo "commit_sha=\$\(git rev-parse HEAD\)" >> "\$GITHUB_OUTPUT"/);
  assert.match(workflow, /ref: \$\{\{ needs\.allocate\.outputs\.commit_sha \}\}/);
  assert.match(workflow, /native-msi-build\.cjs \$env:MSI_VERSION/);
  assert.match(workflow, /verify-native-msi\.cjs/);
  assert.match(workflow, /release-assets\.cjs/);
  assert.match(workflow, /gh release create/);
  assert.match(workflow, /gh release upload/);
  assert.match(workflow, /CloudMeet-\$env:MSI_VERSION-x64\.msi/);
  assert.match(workflow, /CloudMeet-\$MSI_VERSION-x64\.msi/);
  assert.ok(jobs.indexOf('id: allocate-version') < jobs.indexOf('id: commit-ledger'));
  assert.ok(jobs.indexOf('id: commit-ledger') < jobs.indexOf('id: build-msi'));
  assert.ok(jobs.indexOf('id: build-msi') < jobs.indexOf('id: publish-release'));
  assert.ok(jobs.indexOf('id: build-msi') < jobs.indexOf('Verify native MSI'));
  assert.ok(jobs.indexOf('Verify native MSI') < jobs.indexOf('release-assets.cjs'));
  assert.doesNotMatch(workflow, /deploy\/skills\/msi-build-deploy/);
  assert.match(workflow, /permissions:\s*\n\s+contents: write/);
});

test('incorrect test-only workflow is removed', async () => {
  await assert.rejects(fs.access(path.join(path.dirname(workflowPath), 'manual-test.yml')));
});
