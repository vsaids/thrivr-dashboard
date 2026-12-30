import assert from 'node:assert/strict'
import { test } from 'node:test'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { TrackerLayout, type Tab } from '../src/components/layout/TrackerLayout'

for (const isAdmin of [false, true]) {
  test(`navigation and home cards omit removed tabs for ${isAdmin ? 'admins' : 'users'}`, () => {
    const html = renderToStaticMarkup(
      <TrackerLayout
        storageDescription="Private"
        username="Example"
        email="example@example.invalid"
        isAdmin={isAdmin}
        onSignOut={() => {}}
      >
        {(tab) => <p>{tab}</p>}
      </TrackerLayout>,
    )
    assert.doesNotMatch(html, />UI preview<|>Settings<|Compare two sample styles|data backup/)
    assert.doesNotMatch(html, />Profile</)
    assert.match(html, /<button[^>]*aria-label="Edit profile for Example"/)
    assert.match(html, />LifeStyle</)
    assert.match(html, />Health</)
    assert.match(html, />Budget</)
    assert.doesNotMatch(html, />Dashboard<|>Preparation<|>Carrier<|>Calendar<|>Daily log<|>Labs<|>Checklist<|>Documents<|>Upload</)
    if (isAdmin) assert.match(html, /Manage user accounts/)
    else assert.doesNotMatch(html, /Manage user accounts/)
  })
}

const groups: { tab: Tab; features: string[]; excluded: string[] }[] = [
  { tab: 'LifeStyle', features: ['Daily log', 'Calendar', 'Checklist'], excluded: ['Labs', 'Carrier', 'Dashboard', '2027 Goals'] },
  { tab: 'Health', features: ['Dashboard', 'Preparation', '2027 Goals', 'Labs', 'Documents', 'Upload'], excluded: ['Carrier', 'Daily log', 'Checklist'] },
  { tab: 'Budget', features: ['Carrier', 'Documents', 'Upload'], excluded: ['Preparation', 'Labs', 'Daily log', '2027 Goals'] },
]

for (const { tab, features, excluded } of groups) {
  test(`${tab} opens its existing feature cards rather than an empty page`, () => {
    const html = renderToStaticMarkup(
      <TrackerLayout initialTab={tab} storageDescription="Private" username="Example" email="example@example.invalid" isAdmin={false} onSignOut={() => {}}>
        {() => <p>Unexpected content route</p>}
      </TrackerLayout>,
    )
    for (const feature of features) assert.ok(html.includes(`>${feature}<`), `${feature} should be available in ${tab}`)
    for (const feature of excluded) assert.ok(!html.includes(`>${feature}<`), `${feature} should not be available in ${tab}`)
    assert.doesNotMatch(html, /Unexpected content route/)
    assert.match(html, /Edit profile for Example/)
  })
}

test('an existing feature renders with a return link to its group', () => {
  const html = renderToStaticMarkup(
    <TrackerLayout initialTab="Carrier" storageDescription="Private" username="Example" email="example@example.invalid" isAdmin={false} onSignOut={() => {}}>
      {(tab) => <p>{tab === 'Carrier' ? 'Carrier content' : 'Wrong feature'}</p>}
    </TrackerLayout>,
  )
  assert.match(html, /Carrier content/)
  assert.match(html, /aria-label="Back to Budget"/)
  assert.doesNotMatch(html, /Wrong feature/)
})

test('the internal profile screen remains available for onboarding without a navigation tab', () => {
  const html = renderToStaticMarkup(
    <TrackerLayout
      initialTab="Profile"
      storageDescription="Private"
      username="Example"
      email="example@example.invalid"
      isAdmin={false}
      onSignOut={() => {}}
    >
      {(tab) => <p>{tab === 'Profile' ? 'Profile editor content' : 'Other content'}</p>}
    </TrackerLayout>,
  )
  assert.match(html, />Edit profile</)
  assert.match(html, /Profile editor content/)
  assert.match(html, /aria-label="Edit profile for Example" aria-current="page"/)
  assert.doesNotMatch(html, />Profile</)
})
