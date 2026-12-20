import { rankProfiles } from '../../utils/reports'
import { hours } from '../../types/study'
import { formatHours } from '../../utils/formatHours'
import { rankingName } from '../../utils/rankingName'
import type { ProfileSummary } from '../../types/profile'

export default function Ranking({ profiles, selected }: {
  profiles: ProfileSummary[]
  selected: ProfileSummary
}) {
  return (
    <div className="ranking-scroll">
      <table aria-label="Profile ranking">
        <thead>
          <tr>
            <th scope="col">Profile</th>
            <th scope="col">Active days</th>
            <th scope="col">Total learning time</th>
            <th scope="col">Status</th>
          </tr>
        </thead>
        <tbody>
          {rankProfiles(profiles).map((profile, index) => (
            <tr key={profile.id} aria-current={profile.id === selected.id}>
              <th scope="row">
                <div className="login-person">
                  <span className="rank">#{index + 1}</span>
                  <img src={profile.avatar} alt="" />
                  <span className="profile-name" title={profile.name}>{rankingName(profile.name)}</span>
                </div>
              </th>
              <td>{profile.activeDays}</td>
              <td>{profile.learningUnits == null ? formatHours(profile.learningMinutes) : hours(profile.learningUnits)}</td>
              <td><span className={`profile-status ${profile.status}`}>{profile.status}</span></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
