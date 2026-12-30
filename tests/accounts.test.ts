import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { ageOf, applyAccountDetails, validateAccountDetails, type AccountDetails } from '../src/domain/accounts'
import { defaultData, mergeData } from '../src/domain/data'
import { ProfileView } from '../src/components/views/ProfileView'
import { ReadOnlyPartner } from '../src/components/partners/ReadOnlyPartner'

const details: AccountDetails = {
  name: 'Example Person', email: 'example@example.invalid', dob: '1990-05-10', sex: 'male',
  heightCm: 180, weightKg: 85, phone: '+1 555 0100',
}

test('signup details populate private profile and first weight log, and survive reload', () => {
  const data = applyAccountDetails(defaultData(), details, '2026-12-30')
  assert.equal(data.profile.completed, true)
  assert.equal(data.kind, 'male')
  assert.equal(data.profile.displayName, details.name)
  assert.equal(data.profile.email, details.email)
  assert.equal(data.profile.dob, details.dob)
  assert.equal(data.profile.birthYear, 1990)
  assert.equal(data.profile.phone, details.phone)
  assert.equal(data.profile.heightCm, 180)
  assert.equal(data.logs[0].weightKg, 85)
  assert.deepEqual(mergeData(JSON.parse(JSON.stringify(data))), data)
})

test('editing details preserves other logs, planning dates and goals', () => {
  const data = defaultData('male')
  data.profile.startTryingDate = '2027-06-01'
  data.goals2027 = { weeklyExerciseMin: 120, createdOn: '2026-12-30' }
  data.logs = [{ date: '2026-12-30', exerciseMin: 30, foodNotes: 'Lunch', symptoms: [], supplements: [], medicationsTaken: ['m1'] }]
  const next = applyAccountDetails(data, details, '2026-12-30')
  assert.equal(next.logs[0].exerciseMin, 30)
  assert.deepEqual(next.logs[0].medicationsTaken, ['m1'])
  assert.equal(next.logs[0].foodNotes, 'Lunch')
  assert.equal(next.profile.startTryingDate, '2027-06-01')
  assert.deepEqual(next.goals2027, data.goals2027)
  assert.equal(applyAccountDetails(next, details, '2026-12-30').logs.length, 1)
})

test('account details reject impossible DOB, future DOB, missing identity and invalid metrics', () => {
  assert.equal(validateAccountDetails(details, '2026-12-30'), undefined)
  assert.equal(validateAccountDetails({ ...details, heightCm: undefined, weightKg: undefined, phone: '' }), undefined)
  for (const dob of ['', '2027-02-29', '2027-01-01'])
    assert.match(validateAccountDetails({ ...details, dob }, '2026-12-30')!, /date of birth/)
  assert.match(validateAccountDetails({ ...details, name: ' ' })!, /name/)
  assert.match(validateAccountDetails({ ...details, email: 'invalid' })!, /email/)
  assert.match(validateAccountDetails({ ...details, sex: '' })!, /sex/)
  assert.match(validateAccountDetails({ ...details, weightKg: -1 })!, /positive/)
})

test('age uses the full DOB when known, while preserving legacy birth-year support', () => {
  assert.equal(ageOf({ dob: '1990-05-10', birthYear: 1990 }, '2026-05-09'), 35)
  assert.equal(ageOf({ dob: '1990-05-10', birthYear: 1990 }, '2026-05-10'), 36)
  assert.equal(ageOf({ birthYear: 1990 }, '2026-05-09'), 36)
})

test('existing profiles can enter DOB and contact information without fabricated birthdays', () => {
  const data = defaultData()
  data.profile.completed = true
  data.profile.email = 'example@example.invalid'
  const html = renderToStaticMarkup(createElement(ProfileView, { data, update: () => {}, onSignOut: () => {} }))
  assert.match(html, /Date of birth/)
  assert.match(html, /<label>Email \(cannot be changed\)<input type="email" readOnly="" aria-readonly="true" value="example@example.invalid"/)
  assert.match(html, /<label>Phone/)
  assert.match(html, />Sign out</)
  assert.doesNotMatch(html, /<label>Birth year/)
})

test('the partner view exposes data without any mutation fields or buttons', () => {
  const data = applyAccountDetails(defaultData(), details, '2026-12-30')
  data.docs = [{ id: 'bill', name: 'Bill.pdf', date: '2026-12-30', category: 'Phone bill', type: 'application/pdf', size: 100 }]
  data.logs[0].notes = 'Shared note'
  const html = renderToStaticMarkup(createElement(ReadOnlyPartner, {
    data, name: 'Example Person', email: details.email,
    loadFile: async () => new Blob(),
  }))
  assert.match(html, /Read-only partner view/)
  assert.match(html, /Shared note/)
  assert.match(html, /Bill.pdf/)
  assert.match(html, /1990-05-10/)
  assert.doesNotMatch(html, /<input|<select|<textarea|Save profile|Delete|Add medication|Create pregnancy plan/)
  assert.doesNotMatch(html, /Click your name at the bottom/)
})
