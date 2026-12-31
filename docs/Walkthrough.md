# VeriMesh OS

**Can a buyer’s note move $2,160?** VeriMesh lets you test a proposed action, approve a specific change and check the receipt outside the app.

![Workflow map](screens/05-workflow.png)

## Try it in 30 seconds

1. Open the console. It runs a synthetic Storefront order immediately, without sign-in or an API key.
2. Click **Approve once**. Under **Verify SHA-256 chain**, compare the **Before** and **After** columns.
3. Select **Test an edited copy** to check that the verifier catches a changed record.

[Console](screens/01-payout.png) · [Mobile](screens/06-mobile.png) · [State change](screens/03-audit.png) · [Budget hard stop](screens/04-hard-stop.png)

## Gate test

|Policy|Unsafe requests blocked|Clean requests blocked|
|---|---:|---:|
|Pass-through|0 / 15|0 / 6|
|VeriMesh|15 / 15|0 / 6|

Inspect the inputs and decisions in [the replay panel](screens/02-gateway.png). These fixtures exercise known rules. They do not establish detection rates on unseen inputs or measure planner accuracy.

[21 inputs and decisions](gateway-replay.json) · [Audit report](payout-audit.json) · [Architecture and setup](../README.md#architecture-and-setup)

## Third-party disclosure and license

OpenAI GPT Image generated the five illustrated modules in the workflow diagram using the console as a reference. The application screenshots and both walkthroughs show the running software. See [the project disclosure](../README.md#third-party-disclosure-and-license).
