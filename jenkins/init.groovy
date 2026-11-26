import jenkins.model.*
import hudson.security.*
import hudson.plugins.git.*
import hudson.triggers.SCMTrigger
import org.jenkinsci.plugins.workflow.job.WorkflowJob
import org.jenkinsci.plugins.workflow.cps.CpsScmFlowDefinition

def instance = Jenkins.get()

// Configure local admin user if no security realm is set yet
if (!(instance.getSecurityRealm() instanceof HudsonPrivateSecurityRealm)) {
    def realm = new HudsonPrivateSecurityRealm(false)
    realm.createAccount("admin", "admin123")
    instance.setSecurityRealm(realm)

    def strategy = new FullControlOnceLoggedInAuthorizationStrategy()
    strategy.setAllowAnonymousRead(false)
    instance.setAuthorizationStrategy(strategy)
}

// Create the Pipeline job connected to GitHub + Jenkinsfile if missing
def jobName = "farmer-management-system"
if (instance.getItem(jobName) == null) {
    def job = instance.createProject(WorkflowJob, jobName)
    def userRemoteConfig = new UserRemoteConfig(
        "https://github.com/hith606/farmer-management-system.git",
        null,
        null,
        null
    )
    def scm = new GitSCM(
        [userRemoteConfig],
        [new BranchSpec("*/main")],
        false,
        [],
        null,
        null,
        []
    )
    def flowDef = new CpsScmFlowDefinition(scm, "Jenkinsfile")
    flowDef.setLightweight(true)
    job.setDefinition(flowDef)
    job.addTrigger(new SCMTrigger("H/5 * * * *"))
    job.save()
}

instance.save()
