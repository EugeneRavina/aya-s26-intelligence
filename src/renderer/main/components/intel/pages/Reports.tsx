// The reports planned for a later phase
import { Page } from '../parts'
import Style from '../Ui.module.scss'

const reports = [
  ['Full device intelligence', 'Everything below in one document'],
  ['Device inventory', 'Every app, with version and source'],
  ['Running processes', 'What was open at scan time'],
  ['Background services', 'Services and the apps that own them'],
  ['Battery use', 'What drained the battery'],
  ['Memory and CPU', 'How busy the phone was'],
  ['Network use', 'Data per app'],
  ['Permissions and security', 'Who can reach what'],
  ['Unidentified components', 'What still needs a look'],
]

export default function Reports() {
  return (
    <Page
      title="Reports"
      subtitle="Not built yet. Reports will name your apps and stay on this PC."
      always
    >
      <div className={Style.grid}>
        {reports.map(([title, detail]) => (
          <section key={title} className={Style.card}>
            <h2>{title}</h2>
            <p className={Style.muted}>{detail}</p>
            <span className={`${Style.muted} ${Style.small}`}>Planned</span>
          </section>
        ))}
      </div>
    </Page>
  )
}
