// Uses the short-lived token provided by google-github-actions/auth. Never logs credentials.
const expected=['firebase.projects.get','firebasehosting.sites.get','firebasehosting.sites.list','firebasehosting.sites.update'];
(async()=>{
  const token=process.env.JRCC_ACCESS_TOKEN,site=process.env.JRCC_HOSTING_SITE;
  if(!token||!['jrcc-team-calendar','workflow-arangement'].includes(site))throw new Error('Missing short-lived authentication or invalid site.');
  const headers={Authorization:'Bearer '+token,'Content-Type':'application/json'};
  const permissionResponse=await fetch('https://cloudresourcemanager.googleapis.com/v1/projects/workflow-arangement:testIamPermissions',{method:'POST',headers,body:JSON.stringify({permissions:expected})});
  const granted=await permissionResponse.json();
  if(!permissionResponse.ok||expected.some(permission=>!granted.permissions?.includes(permission)))throw new Error('Hosting publication permission check failed.');
  const response=await fetch('https://firebasehosting.googleapis.com/v1beta1/projects/workflow-arangement/sites/'+site,{headers});
  if(!response.ok)throw new Error('Hosting site read failed: '+response.status);
  console.log(JSON.stringify({project:'workflow-arangement',site,publicationPermissionsVerified:true,hostingReleasesCreated:0,productionDataWritten:false}));
})().catch(error=>{console.error(error.message);process.exitCode=1;});
