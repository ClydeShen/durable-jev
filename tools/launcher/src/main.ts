import { controlServer } from './control-server.js'
import { openBrowser, readyBanner, waitUntilReady } from './ready.js'
import { consoleUrl, controlPort, domainUiUrls, loadServices } from './services.js'
import { Supervisor } from './supervisor.js'

const domainSetting = process.env.DOMAINS ?? 'logistics'
const supervisor = new Supervisor(await loadServices(domainSetting))
const domainUis = domainUiUrls(domainSetting)
supervisor.startAll()
controlServer(supervisor).listen(controlPort, 'localhost')
const modelMode = process.env.MODEL_MODE ?? 'scripted'
process.stdout.write(`[launcher] starting the demo (MODEL_MODE=${modelMode}) …\n`)
void waitUntilReady(consoleUrl, domainUis).then((ready) => {
  if (!ready) {
    const urls = [consoleUrl, ...domainUis.map((entry) => entry.url)].join(', ')
    process.stdout.write(`[launcher] the demo did not answer at ${urls}; see the log above\n`)
    return
  }
  process.stdout.write(readyBanner(consoleUrl, modelMode, domainUis))
  openBrowser(consoleUrl)
})

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    supervisor.stopAll()
    process.exit(0)
  })
}
