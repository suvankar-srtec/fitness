import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import filterOrganizationNavigation from '../app/components/filterOrganizationNavigation.js';
import {defaultOrganizationAccess} from '../lib/organization-access.mjs';
const button=label=>React.createElement('button',{},label);
const group=(label,...children)=>React.createElement('section',{label},...children);
const tree=()=>React.createElement('nav',{},group('Reports',button('Member Information'),button('Payment Transactions'),button('Attendance'),button('Audit Report')),group('Media',button('Announcements'),button('Videos')));
function labels(nodes){return React.Children.toArray(nodes).flatMap(node=>typeof node==='string'?[node]:React.isValidElement(node)?[...(node.props.label?[node.props.label]:[]),...labels(node.props.children)]:[]);}
function user(features){const policy=defaultOrganizationAccess();policy.roles.admin.features=features;return {role:'admin',organizationAccess:policy};}
test('audit-only access keeps Reports and its Audit Report submenu',()=>{assert.deepEqual(labels(filterOrganizationNavigation(tree(),user(['audit']))),['Reports','Audit Report']);});
test('Media retains only enabled children and disappears if both are disabled',()=>{assert.deepEqual(labels(filterOrganizationNavigation(tree(),user(['videos']))),['Media','Videos']);assert.deepEqual(labels(filterOrganizationNavigation(tree(),user(['announcements']))),['Media','Announcements']);assert.deepEqual(labels(filterOrganizationNavigation(tree(),user([]))),[]);});
test('Reports keeps existing report features without granting audit access',()=>{assert.deepEqual(labels(filterOrganizationNavigation(tree(),user(['attendance']))),['Reports','Attendance']);assert.deepEqual(labels(filterOrganizationNavigation(tree(),user(['members','payments']))),['Reports','Member Information','Payment Transactions']);});
