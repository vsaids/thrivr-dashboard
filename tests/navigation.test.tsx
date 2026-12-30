import assert from 'node:assert/strict'
import { test } from 'node:test'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { TrackerLayout } from '../src/components/layout/TrackerLayout'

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
    assert.match(html, /Profile/)
    assert.match(html, /Preparation/)
    if (isAdmin) assert.match(html, /Manage user accounts/)
    else assert.doesNotMatch(html, /Manage user accounts/)
  })
}
