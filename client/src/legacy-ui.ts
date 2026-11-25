// @ts-nocheck
import countryData from './countries.json'
const specialPhoneLengths = {'Australia':[9],'Bangladesh':[10],'Belgium':[8,9],'Brazil':[10,11],'Canada':[10],'Denmark':[8],'France':[9],'Hong Kong':[8],'India':[10],'Israel':[8,9],'Japan':[9,10],'Mexico':[10],'Netherlands':[9],'Norway':[8],'Pakistan':[10],'Philippines':[10],'Poland':[9],'Portugal':[9],'Qatar':[8],'Saudi Arabia':[9],'Singapore':[8],'South Africa':[9],'Spain':[9],'Sri Lanka':[9],'Switzerland':[9],'Taiwan':[9],'Thailand':[8,9],'Türkiye':[10],'United Arab Emirates':[8,9],'United States':[10]};
const ranges={'Austria':[4,13],'China':[7,12],'Finland':[5,12],'Germany':[4,13],'Indonesia':[7,12],'Ireland':[7,9],'Italy':[6,11],'Malaysia':[7,10],'New Zealand':[8,10],'Korea, South':[8,10],'Sweden':[7,10],'United Kingdom':[7,10]};
function phoneLengths(country,dial){if(specialPhoneLengths[country])return specialPhoneLengths[country];const r=ranges[country]||[6,15-String(dial).length];return Array.from({length:r[1]-r[0]+1},(_,i)=>r[0]+i)}

export function mountLegacyUi() {
const USERS = [{id:"role-host",name:"Host/Requester",role:"HOST_REQUESTER"},{id:"role-export-control",name:"Export Control",role:"EXPORT_CONTROL"},{id:"role-security-reception",name:"Security/Reception",role:"RECEPTION"}]
const BRAND_LOGO='/brand.svg'
const STATUS_LABELS={DRAFT:'Draft',VISITOR_FORM_PENDING:'Visitor Details Pending',VISITOR_FORM_SUBMITTED:'Visitor Details Saved',REVISION_REQUIRED:'Revision Required',HOST_REVIEW:'Host Review',PENDING_EC_REVIEW:'Pending Export Control Review',EC_REVIEW:'Export Control Review',PENDING_DOCUMENTATION:'Pending Information',DOCUMENTATION_SUBMITTED:'Information Submitted',EC_RE_REVIEW_REQUIRED:'Export Control Re-Review Required',APPROVED:'Approved',PARTIALLY_APPROVED:'Partially Approved',REJECTED:'Rejected',CANCELLED:'Cancelled',VERIFICATION_IN_PROGRESS:'Verification in Progress',RECEPTION_VERIFICATION:'Ready for Check-In',CHECKED_IN:'Checked In',COMPLETED:'Checked Out',NO_SHOW:'No-Show',ENTRY_REJECTED:'Entry Rejected',VISIT_PROCESS_COMPLETED:'Visit Completed',UPCOMING:'Expected',SUBMITTED:'Saved',PENDING:'Pending',NOT_APPLICABLE:'Not Applicable',RESOLVED:'Resolved',NotVerified:'Not Verified',Verified:'Verified',Rejected:'Rejected'}
const STATUS_HELP={DRAFT:'Not started or still being prepared.',VISITOR_FORM_PENDING:'One or more visitor forms still need to be saved.',VISITOR_FORM_SUBMITTED:'All visitor details are saved and ready for host review.',REVISION_REQUIRED:'Export Control requested changes to this visitor record.',HOST_REVIEW:'The host is reviewing the completed visitor information.',PENDING_EC_REVIEW:'Waiting for Export Control screening.',PENDING_DOCUMENTATION:'Additional visitor information has been requested.',DOCUMENTATION_SUBMITTED:'Requested information was submitted for review.',EC_RE_REVIEW_REQUIRED:'Updated information requires another Export Control review.',APPROVED:'All visitors in this request are approved.',PARTIALLY_APPROVED:'At least one visitor is approved and at least one is rejected.',REJECTED:'Export Control rejected this request or visitor.',CANCELLED:'The host cancelled this request.',VERIFICATION_IN_PROGRESS:'Security verification has started.',RECEPTION_VERIFICATION:'Identity and declared assets are verified for check-in.',CHECKED_IN:'The visitor is currently inside the site.',COMPLETED:'The visitor checked out and returned the badge.',NO_SHOW:'The visitor did not arrive for the scheduled visit.',ENTRY_REJECTED:'Security rejected entry during verification.',VISIT_PROCESS_COMPLETED:'Every scheduled visitor record has reached a final outcome.',UPCOMING:'The visit is scheduled but reception processing has not started.',SUBMITTED:'The visitor information has been saved.',PENDING:'A decision or action is still required.',NOT_APPLICABLE:'This check does not apply to the record.',RESOLVED:'The requested update has been completed.',NotVerified:'The declared asset has not been verified.',Verified:'The declared asset was verified.',Rejected:'The declared asset was rejected.'}
const STATUS_TONES={APPROVED:'success',VISIT_PROCESS_COMPLETED:'success',COMPLETED:'success',CHECKED_IN:'success',SUBMITTED:'success',RESOLVED:'success',Verified:'success',REJECTED:'danger',CANCELLED:'danger',ENTRY_REJECTED:'danger',Rejected:'danger',NO_SHOW:'warning',PARTIALLY_APPROVED:'warning',PENDING_DOCUMENTATION:'warning',REVISION_REQUIRED:'warning',EC_RE_REVIEW_REQUIRED:'warning',PENDING_EC_REVIEW:'information',DOCUMENTATION_SUBMITTED:'information',EC_REVIEW:'information',VERIFICATION_IN_PROGRESS:'information',RECEPTION_VERIFICATION:'information',VISITOR_FORM_SUBMITTED:'information',VISITOR_FORM_PENDING:'information',UPCOMING:'information',DRAFT:'neutral',PENDING:'neutral',NOT_APPLICABLE:'neutral',NotVerified:'neutral'}
const COUNTRIES=countryData.map(item=>({...item,lengths:phoneLengths(item.name,item.dial)}))
const REQUEST_FIELD_LABELS={firstName:'First Name',middleName:'Middle Name',lastName:'Last Name',designation:'Designation/Position Held',citizenship:'Citizenship',companyName:'Full Name of Visitor Company',companyAddress:'Company Address',officeCity:'Company City',officeCountry:'Company Country',phoneCountry:'Phone Country Code',telephone:'Phone Number',email:'Email Address',idType:'ID Type',otherIdType:'Government-Issued ID Type',assets:'Declared Assets'}
const app=document.getElementById('app')
const modalRoot=document.getElementById('modal-root')
const toastRoot=document.getElementById('toast-root')
const tooltipRoot=document.getElementById('tooltip-root')
let user=USERS.find(item=>item.id===localStorage.getItem('visitor.session'))||null
let viewToken=0
let visitorDraft=null
let modalReturnFocus=null

const h=value=>String(value??'').replace(/[&<>'"]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[char]))
const label=value=>STATUS_LABELS[value]||String(value||'').replaceAll('_',' ').toLowerCase().replace(/\b\w/g,char=>char.toUpperCase())
const fmtDate=value=>value?new Date(value.length===10?value+'T00:00:00':value).toLocaleDateString(undefined,{year:'numeric',month:'short',day:'numeric'}):'Not scheduled'
const fmtTime=value=>value?new Date(value).toLocaleString():'Pending'
const fmtIst=value=>value?new Date(value).toLocaleString(undefined,{timeZone:'Asia/Kolkata',year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})+' IST':'Not scheduled'
const fmtDateRange=(start,end)=>!start?'Not Scheduled':!end||start===end?fmtDate(start):fmtDate(start)+' – '+fmtDate(end)
const fmtBytes=value=>value>=1048576?(value/1048576).toFixed(1)+' MB':Math.max(1,Math.round(value/1024))+' KB'
const chip=value=>{const tone=STATUS_TONES[value]||'neutral',help=STATUS_HELP[value]||label(value);return'<span class="status-chip status-'+tone+'" data-tooltip="'+h(help)+'" aria-label="'+h(label(value)+': '+help)+'">'+h(label(value))+'</span>'}
function breadcrumbMarkup(){const path=location.pathname,items=[['Dashboard','/dashboard']];if(path.startsWith('/visitor-requests')||path.startsWith('/visitor-forms'))items.push(['Visitor Requests','/visitor-requests']);if(path==='/visitor-requests/new')items.push(['Create Request','']);else if(/^\/visitor-requests\/[^/]+$/.test(path))items.push(['Request Details','']);else if(path.startsWith('/visitor-forms/'))items.push(['Visitor Information','']);else if(path==='/visitor-history')items.push(['Visitor History','']);else if(path==='/pending-actions')items.push(['Pending Actions','']);else if(path==='/reports')items.push(['Reports','']);if(items.length===1&&path==='/dashboard')return'';return'<nav class="breadcrumb" aria-label="Breadcrumb"><ol>'+items.map((item,index)=>'<li>'+(item[1]&&index<items.length-1?'<a href="'+item[1]+'" data-route>'+h(item[0])+'</a>':'<span aria-current="page">'+h(item[0])+'</span>')+'</li>').join('')+'</ol></nav>'}
const pageHeader=(eyebrow,title,subtitle='',actions='')=>breadcrumbMarkup()+'<header class="page-header"><div>'+(eyebrow?'<p class="eyebrow">'+h(eyebrow)+'</p>':'')+'<h1 class="display">'+h(title)+'</h1>'+(subtitle?'<p class="muted small">'+h(subtitle)+'</p>':'')+'</div>'+actions+'</header>'
const errorBox=message=>'<div class="error-box" role="status"><span>'+h(message)+'</span><button class="text-button" data-render>Retry</button></div>'
const requiredMark=required=>required?'<span class="required-mark" aria-hidden="true"> *</span>':''
const field=(name,title,value='',type='text',required=false,extraClass='')=>'<label class="field '+h(extraClass)+'">'+h(title)+requiredMark(required)+'<input name="'+h(name)+'" type="'+h(type)+'" value="'+h(value)+'" '+(required?'required aria-required="true"':'')+'></label>'
const textareaField=(name,title,value='',required=false,extraClass='')=>'<label class="field '+h(extraClass)+'">'+h(title)+requiredMark(required)+'<textarea name="'+h(name)+'" rows="4" '+(required?'required aria-required="true"':'')+'>'+h(value)+'</textarea></label>'
const selectField=(name,title,value,options,required=false,extraClass='')=>'<label class="field '+h(extraClass)+'">'+h(title)+requiredMark(required)+'<select name="'+h(name)+'" '+(required?'required aria-required="true"':'')+'>'+options.map(option=>'<option value="'+h(option.value??option)+'" '+((option.value??option)===value?'selected':'')+'>'+h(option.label??option)+'</option>').join('')+'</select></label>'
const infoField=(title,value,strong=false)=>'<p><strong>'+h(title)+':</strong> <span '+(strong?'class="link"':'')+'>'+h(value||'N/A')+'</span></p>'
const recordList=(items,render,empty)=>items&&items.length?items.map(render).join(''):'<p class="muted small">'+h(empty)+'</p>'
const privacyNotice=()=>'<aside class="privacy-notice" role="note"><strong>Privacy notice:</strong> Use visitor information only for authorized screening, access, safety, and audit purposes. Do not copy or disclose it outside the approved workflow.</aside>'
const brandMarkup=(linked=true)=>(linked?'<a href="/dashboard" data-route class="brand" aria-label="Rolls-Royce home">':'<div class="brand">')+'<img class="brand-logo" src="'+BRAND_LOGO+'" alt="Rolls-Royce">'+(linked?'</a>':'</div>')
const footerMarkup=()=>'<footer class="site-footer"><div class="footer-inner"><span>© '+new Date().getFullYear()+' Rolls-Royce plc</span><span class="footer-privacy">Visitor information is available only to authorized personnel for approved visitor-processing purposes.</span><a class="footer-top" href="#app">Back to top <span aria-hidden="true">↑</span></a></div></footer>'
const initials=value=>String(value||'').split(/[\s/]+/).filter(Boolean).slice(0,2).map(item=>item[0]).join('').toUpperCase()
const emptyState=(title,message,action='')=>'<div class="empty-state"><span class="empty-state-icon" aria-hidden="true">◇</span><h2>'+h(title)+'</h2><p>'+h(message)+'</p>'+action+'</div>'
const errorState=(title,message)=>'<section class="error-state" role="alert"><span class="error-state-code" aria-hidden="true">!</span><div><h1 class="display">'+h(title)+'</h1><p>'+h(message)+'</p><a href="/dashboard" data-route class="primary-button">Return to Dashboard</a></div></section>'
const loadingState=labelText=>'<div class="skeleton-state" role="status" aria-live="polite" aria-busy="true"><span class="sr-only">'+h(labelText)+'</span><div class="skeleton skeleton-title"></div><div class="skeleton-grid"><div class="skeleton skeleton-card"></div><div class="skeleton skeleton-card"></div><div class="skeleton skeleton-card"></div><div class="skeleton skeleton-card"></div></div><div class="skeleton skeleton-panel"></div></div>'
const filterChip=(text,name='')=>name?'<button type="button" class="filter-chip" data-clear-filter="'+h(name)+'">'+h(text)+'<span aria-hidden="true">×</span></button>':'<span class="filter-chip">'+h(text)+'</span>'

async function api(path,options={}){
  const headers={...(options.body?{'Content-Type':'application/json'}:{}),...(options.headers||{})}
  if(user)headers['X-Visitor-Role']=user.id
  const response=await fetch(path,{...options,headers})
  if(response.status===401&&user){user=null;localStorage.removeItem('visitor.session');go('/login');throw new Error('Your session ended. Please sign in again.')}
  const contentType=response.headers.get('content-type')||''
  const data=contentType.includes('application/json')?await response.json():await response.text()
  if(!response.ok)throw new Error(data.error||data||'The request could not be completed.')
  return data
}

function go(path){history.pushState({},'',path);render().then(()=>document.getElementById('main-content')?.focus())}
function toast(message,type=''){toastRoot.innerHTML='<div class="toast '+h(type)+'">'+h(message)+'</div>';setTimeout(()=>{toastRoot.innerHTML=''},3200)}
function showTooltip(target){const message=target.dataset.tooltip;if(!message)return;tooltipRoot.textContent=message;tooltipRoot.hidden=false;const targetBox=target.getBoundingClientRect(),tooltipBox=tooltipRoot.getBoundingClientRect(),left=Math.max(12,Math.min(window.innerWidth-tooltipBox.width-12,targetBox.left+(targetBox.width-tooltipBox.width)/2)),above=targetBox.top-tooltipBox.height-8;tooltipRoot.style.left=left+'px';tooltipRoot.style.top=(above>=8?above:targetBox.bottom+8)+'px'}
function hideTooltip(){tooltipRoot.hidden=true;tooltipRoot.textContent=''}
function closeModal(){modalRoot.innerHTML='';modalRoot.onkeydown=null;app.removeAttribute('inert');document.body.classList.remove('modal-open');if(modalReturnFocus?.isConnected)modalReturnFocus.focus();modalReturnFocus=null}
function modal(title,body,submitLabel,onSubmit,tone='primary'){
  modalReturnFocus=document.activeElement
  app.setAttribute('inert','');document.body.classList.add('modal-open')
  modalRoot.innerHTML='<div class="modal-backdrop" role="presentation"><section class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title"><h2 id="modal-title">'+h(title)+'</h2><div style="margin-top:18px">'+body+'</div><div class="modal-actions"><button class="secondary-button" id="modal-cancel">Cancel</button><button class="'+tone+'-button" id="modal-submit">'+h(submitLabel)+'</button></div></section></div>'
  document.getElementById('modal-cancel').onclick=closeModal
  modalRoot.querySelector('.modal-backdrop').onclick=event=>{if(event.target===event.currentTarget)closeModal()}
  document.getElementById('modal-submit').onclick=async event=>{const button=event.currentTarget;button.disabled=true;try{await onSubmit();closeModal()}catch(reason){button.disabled=false;toast(reason.message,'error')}}
  modalRoot.onkeydown=event=>{if(event.key!=='Tab')return;const controls=[...modalRoot.querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),a[href]')].filter(item=>item.offsetParent!==null);if(!controls.length)return;const first=controls[0],last=controls[controls.length-1];if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus()}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus()}}
  const first=modalRoot.querySelector('input,textarea,select');(first||document.getElementById('modal-submit')).focus()
}

function navigation(){
  const byRole={
    HOST_REQUESTER:[['Dashboard','/dashboard'],['Visitor Requests','/visitor-requests'],['Visitor History','/visitor-history']],
    EXPORT_CONTROL:[['Dashboard','/dashboard'],['Pending Actions','/pending-actions'],['Visitor History','/visitor-history'],['Reports','/reports']],
    RECEPTION:[['Dashboard','/dashboard'],['Visitor History','/visitor-history'],['Reports','/reports']]
  }
  const path=location.pathname
  return byRole[user.role].map(item=>'<a href="'+item[1]+'" data-route class="nav-link '+(path===item[1]?'active':'')+'" '+(path===item[1]?'aria-current="page"':'')+'>'+h(item[0])+'</a>').join('')
}

function shell(){
  const nav=navigation()
  app.innerHTML='<a class="skip-link" href="#main-content">Skip to Content</a><div class="app-shell"><header class="site-header"><div class="header-main">'+brandMarkup()+'<nav class="horizontal-nav" aria-label="Primary navigation">'+nav+'</nav><details class="mobile-navigation"><summary aria-label="Open navigation"><span class="menu-lines" aria-hidden="true"><span></span><span></span><span></span></span>Menu</summary><nav class="mobile-navigation-panel" aria-label="Mobile navigation">'+nav+'</nav></details><div class="header-actions"><input class="search" id="global-search" placeholder="Search visitors or requests" aria-label="Search visitors or requests"><details class="profile-menu"><summary class="profile-summary" aria-label="Open user menu"><span class="avatar" aria-hidden="true">'+h(initials(user.name))+'</span><span class="profile-copy"><strong>'+h(user.name)+'</strong><small>'+h(label(user.role))+'</small></span></summary><div class="profile-panel"><div class="profile-panel-header"><span class="avatar" aria-hidden="true">'+h(initials(user.name))+'</span><span><strong>'+h(user.name)+'</strong><small>'+h(label(user.role))+'</small></span></div><button class="profile-action" id="logout" type="button">Log Out</button></div></details></div></div></header><main class="content app-main" id="main-content" tabindex="-1"><div id="page" class="page">'+loadingState('Loading visitor records')+'</div></main>'+footerMarkup()+'</div>'
  document.getElementById('logout').onclick=()=>{user=null;localStorage.removeItem('visitor.session');go('/login')}
  document.getElementById('global-search').addEventListener('keydown',event=>{if(event.key==='Enter'&&event.currentTarget.value.trim())go('/visitor-requests?q='+encodeURIComponent(event.currentTarget.value.trim()))})
}

function renderLogin(){
  app.innerHTML='<div class="login-shell"><header class="login-brand-bar">'+brandMarkup(false)+'</header><div class="login-page"><section class="login-card"><div class="login-body"><h1 class="display" style="color:var(--title)">Select Your Role</h1><div class="user-list">'+USERS.map(item=>'<button class="user-choice" data-user="'+h(item.id)+'"><strong>'+h(item.name)+'</strong><span class="tiny link">Select →</span></button>').join('')+'</div></div></section></div>'+footerMarkup()+'</div>'
  app.querySelectorAll('[data-user]').forEach(button=>button.onclick=()=>{user=USERS.find(item=>item.id===button.dataset.user);localStorage.setItem('visitor.session',user.id);go(sessionStorage.getItem('visitor.destination')||'/dashboard');sessionStorage.removeItem('visitor.destination')})
}

function summaryCards(values){return'<section class="summary-grid">'+values.map(item=>{const body='<p>'+h(item[0])+'</p><strong>'+h(item[1])+'</strong>';return item[2]?'<a class="summary-card summary-link" href="'+h(item[2])+'" data-route aria-label="View '+h(item[0])+'">'+body+'</a>':'<article class="summary-card">'+body+'</article>'}).join('')+'</section>'}
function activity(items,title){
  return'<section class="panel"><div class="panel-heading"><h2>'+h(title)+'</h2><a href="/visitor-requests" data-route class="link tiny">View All →</a></div>'+requestTable(items)+'</section>'
}
function requestVisitorGroup(item){
  const names=Array.isArray(item.visitorNames)?item.visitorNames:[],companies=Array.isArray(item.companyNames)?item.companyNames:[]
  const count=Number(item.visitorCount)||names.length||1
  if(count===1){
    const name=names[0]||item.visitorName||'Visitor Details Pending'
    const company=companies[0]||item.companyName||'Company Details Pending'
    return'<div><strong>'+h(name)+'</strong><p class="tiny muted">'+h(company)+'</p></div>'
  }
  const completed=Math.max(0,Math.min(count,Number(item.completedVisitorForms)||0))
  const companyText=companies.length?companies.length+' '+(companies.length===1?'Company':'Companies'):'Company Details Pending'
  return'<div><strong>'+h(count)+'</strong><p class="tiny muted">'+h('Visitors · '+completed+' of '+count+' Forms Saved · '+companyText)+'</p></div>'
}
function requestTable(items){
  if(!items.length)return emptyState('No visitor requests','No records match this view. Create a request or adjust the active filters.')
  const index='<div class="request-list-index" aria-hidden="true"><span>Request</span><span>Visitors</span><span>Visit Range</span><span>Host</span><span>Status</span><span>Details</span></div>'
  return index+'<div class="request-list">'+items.map(item=>{const visitors=Array.isArray(item.visitors)?item.visitors:[];const visitorRows=visitors.map((visitor,index)=>'<tr><td class="strong">'+h(visitor.fullName||'Visitor '+(index+1))+'</td><td>'+h(visitor.companyName||'Pending')+'</td><td>'+h(visitor.citizenship||'Pending')+'</td><td>'+h(visitor.idType||'Pending')+'</td><td>'+chip(visitor.formStatus||'DRAFT')+'</td><td>'+chip(visitor.screeningDecision||'PENDING')+'</td><td>'+h(visitor.assetCount||0)+'</td><td><a href="/visitor-requests/'+h(item.id)+'" data-route class="link">Open</a></td></tr>').join('');return'<details class="request-row"><summary><div><span class="request-summary-label">Request</span><strong class="link">'+h(item.requestNumber)+'</strong></div><div><span class="request-summary-label">Visitors</span>'+requestVisitorGroup(item)+'</div><div><span class="request-summary-label">Visit Range</span><strong>'+h(fmtDateRange(item.visitDate,item.visitEndDate))+'</strong></div><div><span class="request-summary-label">Host</span><strong>'+h(item.hostName||'Unassigned')+'</strong>'+(item.hostDepartment?'<br><span class="tiny muted">'+h(item.hostDepartment)+'</span>':'')+'</div><div><span class="request-summary-label">Status</span>'+chip(item.currentStatus)+'</div><span class="request-expand">View Visitors</span></summary><div class="visitor-row-wrap"><div class="table-wrap"><table class="data-table compact-table visitor-row-table"><thead><tr><th>Visitor</th><th>Full Name of Visitor Company</th><th>Citizenship</th><th>ID Type</th><th>Form Status</th><th>Screening</th><th>Assets</th><th></th></tr></thead><tbody>'+visitorRows+'</tbody></table></div><div class="button-row" style="margin-top:10px"><a href="/visitor-requests/'+h(item.id)+'" data-route class="secondary-button compact-button">Open Request</a></div></div></details>'}).join('')+'</div>'
}

async function dashboardPage(main){
  if(user.role==='RECEPTION'){await receptionPage(main,true);return}
  if(user.role==='EXPORT_CONTROL'){
    const data=await api('/api/ec/dashboard')
    main.innerHTML=pageHeader('','Export Control','','<button class="secondary-button" data-render>Refresh</button>')+summaryCards([['Pending Export Control Review',data.pendingEcReviews,'/visitor-requests?view=pending-ec'],['Pending Documentation',data.pendingDocumentation,'/visitor-requests?view=pending-documentation'],['Approved',data.approved,'/visitor-requests?view=approved'],['Rejected',data.rejected,'/visitor-requests?view=rejected'],['Reception Rejections',data.receptionRejections,'/visitor-requests?view=reception-rejected'],['Visitor History',data.visitorHistory,'/visitor-history']])+activity(data.pendingEcReviewsItems,'Requests Awaiting Export Control Review')
    return
  }
  const data=await api('/api/dashboard')
  main.innerHTML=pageHeader('','Host/Requester','','<div class="button-row"><a href="/visitor-requests/new" data-route class="primary-button">Create Visitor Request</a><button class="secondary-button" data-render>Refresh</button></div>')+summaryCards([['Total Visitors',data.totalRequests,'/visitor-requests'],['Pending Export Control Review',data.pendingEcReviews,'/visitor-requests?view=pending-ec'],['Approved',data.approved,'/visitor-requests?view=approved'],["Today's Visitors",data.todaysVisits,'/visitor-requests?view=today'],['Checked In',data.currentlyInside,'/visitor-requests?view=checked-in'],['Checked Out',data.checkedOut,'/visitor-requests?view=checked-out'],['Pending Documentation',data.pendingDocumentation,'/visitor-requests?view=pending-documentation'],['No-Shows',data.noShows,'/visitor-requests?view=no-show']])+activity(data.recentRequests,'Visitor Activity')+'<div class="split"><a class="panel summary-link" href="/visitor-requests?view=upcoming" data-route><h2>Upcoming Visits</h2><p class="metric-number">'+data.upcomingVisits+'</p></a><a class="panel summary-link" href="/pending-actions" data-route><h2>Requests Awaiting Action</h2><p class="metric-number">'+data.pendingActions+'</p></a></div>'
}

async function requestsPage(main,mode='all'){
  const data=await api('/api/visitor-requests')
  let items=data.items
  let title='Visitor Requests',subtitle='',eyebrow=''
  const parameters=new URLSearchParams(location.search),query=parameters.get('q')?.toLowerCase(),view=parameters.get('view')||''
  if(mode==='history'){items=items.filter(item=>['APPROVED','PARTIALLY_APPROVED','REJECTED','CANCELLED','VISIT_PROCESS_COMPLETED'].includes(item.currentStatus));title='Visitor History'}
  const views={
    'pending-ec':['Pending Export Control Reviews',item=>['PENDING_EC_REVIEW','DOCUMENTATION_SUBMITTED','EC_RE_REVIEW_REQUIRED'].includes(item.currentStatus)],
    'pending-documentation':['Pending Documentation',item=>item.currentStatus==='PENDING_DOCUMENTATION'],
    approved:['Approved Requests',item=>['APPROVED','PARTIALLY_APPROVED'].includes(item.currentStatus)],
    rejected:['Rejected Requests',item=>item.currentStatus==='REJECTED'],
    today:["Today's Visits",item=>item.hasToday],
    'checked-in':['Checked-in Visitors',item=>item.hasCheckedIn],
    'checked-out':['Checked-out Visitors',item=>item.hasCheckedOut],
    'no-show':['No-Shows',item=>item.hasNoShow],
    'reception-rejected':['Reception Rejections',item=>item.hasReceptionRejection],
    upcoming:['Upcoming Visits',item=>item.visitEndDate>istNowParts().date&&!['CANCELLED','REJECTED','VISIT_PROCESS_COMPLETED'].includes(item.currentStatus)]
  }
  const activeView=views[view]?view:''
  if(activeView){title=views[activeView][0];items=items.filter(views[activeView][1])}
  if(query)items=items.filter(item=>[item.requestNumber,item.hostName,...(item.visitorNames||[]),...(item.companyNames||[])].some(value=>String(value||'').toLowerCase().includes(query)))
  const action=user.role==='HOST_REQUESTER'&&mode!=='history'?'<a href="/visitor-requests/new" data-route class="primary-button">Create Visitor Request</a>':''
  const clearPath=mode==='history'?'/visitor-history':'/visitor-requests'
  const filterSummary=query||activeView?'<div class="filter-summary"><span class="small"><strong>'+h(items.length)+'</strong> matching request'+(items.length===1?'':'s')+'</span><div class="filter-chipset">'+(activeView?filterChip(views[activeView][0]):'')+(query?filterChip('Search: '+parameters.get('q')):'')+'<a href="'+clearPath+'" data-route class="filter-clear">Clear All</a></div></div>':''
  main.innerHTML=pageHeader(eyebrow,title,subtitle,action)+filterSummary+'<section class="panel">'+requestTable(items)+'</section>'
}

function istNowParts(){const parts=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date()).filter(item=>item.type!=='literal').map(item=>[item.type,item.value]));return{date:parts.year+'-'+parts.month+'-'+parts.day,time:parts.hour+':'+parts.minute}}
async function createRequestPage(main){
  if(user.role!=='HOST_REQUESTER')throw new Error('Only a host or requester can create a visitor request.')
  const now=istNowParts()
  const blank={value:'',label:'Select'}
  main.innerHTML='<form id="create-form" class="form-page">'+pageHeader('','Create Visitor Request')+privacyNotice()+'<p class="required-note"><span class="required-mark">*</span> Required</p><section class="form-section">'+selectField('visitorType','Visitor Type','',[blank,'External','Internal'],true)+selectField('visitingSite','Site/Facility','',[blank,'Bengaluru','Delhi'],true)+field('numberOfVisitors','Number of Visitors','','number',true)+selectField('visitPurposeType','Purpose of Visit','',[blank,'Technical','Non-Technical','Others'],true)+textareaField('purpose','Brief Description on Visit','',true)+field('areasToVisit','Areas to Visit')+field('mainHostName','Main Host','','text',true)+field('hostDepartment','Host Department')+field('escortingHostName','Escorting Host')+'</section><section class="schedule-card"><div class="schedule-heading"><h2 class="display">Visit Schedule (IST)</h2></div><div class="schedule-grid">'+field('startDate','Start Date','','date',true)+field('startTime','Start Time','','time',true)+field('endDate','End Date','','date',true)+field('endTime','End Time','','time',true)+'</div></section><section id="contractor-options" class="hidden"><label class="check-row"><input type="checkbox" name="faculty"> Facilities Contractor (Only Check This Box if Visitor is a Facilities Contractor)</label><label class="check-row"><input type="checkbox" name="gtr"> Gas Turbine Research Establishment Contractor (Only Check This Box if Visitor is a Gas Turbine Research Establishment Contractor)</label></section><button class="primary-button" type="submit">Save Request</button></form>'
  const typeSelect=document.querySelector('[name="visitorType"]')
  const visitorCount=document.querySelector('[name="numberOfVisitors"]')
  visitorCount.min='1';visitorCount.max='20'
  const contractorOptions=document.getElementById('contractor-options')
  const toggleContractors=()=>{const external=typeSelect.value==='External';contractorOptions.classList.toggle('hidden',!external);if(!external)contractorOptions.querySelectorAll('input').forEach(input=>{input.checked=false})}
  contractorOptions.querySelectorAll('input').forEach(input=>input.addEventListener('change',event=>{if(event.currentTarget.checked)contractorOptions.querySelectorAll('input').forEach(other=>{if(other!==event.currentTarget)other.checked=false})}))
  const startDate=document.querySelector('[name="startDate"]'),startTime=document.querySelector('[name="startTime"]'),endDate=document.querySelector('[name="endDate"]'),endTime=document.querySelector('[name="endTime"]')
  const updateLimits=()=>{startDate.min=now.date;endDate.min=startDate.value||now.date;startTime.min=startDate.value===now.date?now.time:'';if(startDate.value&&endDate.value&&endDate.value<startDate.value)endDate.value=startDate.value;endTime.min=endDate.value&&endDate.value===startDate.value?startTime.value:''}
  typeSelect.onchange=toggleContractors
  ;[startDate,startTime,endDate,endTime].forEach(input=>input.addEventListener('change',updateLimits))
  toggleContractors();updateLimits()
  document.getElementById('create-form').onsubmit=async event=>{
    event.preventDefault();const button=event.submitter;button.disabled=true;const data=new FormData(event.currentTarget)
    const start=new Date(data.get('startDate')+'T'+data.get('startTime')+':00+05:30'),end=new Date(data.get('endDate')+'T'+data.get('endTime')+':00+05:30')
    if(start<=new Date()){button.disabled=false;toast('The visit start must be in the future.','error');return}
    if(end<=start){button.disabled=false;toast('The visit end must be after the visit start.','error');return}
    const payload={visitorType:data.get('visitorType'),visitingSite:data.get('visitingSite'),numberOfVisitors:Number(data.get('numberOfVisitors')),visitPurposeType:data.get('visitPurposeType'),purpose:data.get('purpose'),areasToVisit:data.get('areasToVisit'),mainHostName:data.get('mainHostName'),hostDepartment:data.get('hostDepartment'),escortingHostName:data.get('escortingHostName'),startDate:data.get('startDate'),startTime:data.get('startTime'),endDate:data.get('endDate'),endTime:data.get('endTime'),faculty:data.get('faculty')==='on',gtr:data.get('gtr')==='on'}
    try{const result=await api('/api/visitor-requests',{method:'POST',body:JSON.stringify(payload)});toast('Visitor request created.');go('/visitor-requests/'+result.id)}catch(reason){button.disabled=false;toast(reason.message,'error')}
  }
}

function countrySelect(name,title,value,required=false,extraClass='',withDial=false){const listId='countries-'+name,options=COUNTRIES.map(item=>'<option value="'+h(item.name)+'"'+(withDial?' label="+'+h(item.dial)+'"':'')+'></option>').join('');return'<label class="field '+h(extraClass)+'">'+h(title)+requiredMark(required)+'<input name="'+h(name)+'" list="'+h(listId)+'" value="'+h(value||'')+'" placeholder="Start typing a country" autocomplete="country-name" '+(required?'required aria-required="true"':'')+'><datalist id="'+h(listId)+'">'+options+'</datalist></label>'}
function phoneFields(form,requested){
  const phoneClass=requested.has('phoneCountry')?'requested-field':''
  const numberClass=requested.has('telephone')?'requested-field':''
  return '<div class="phone-fields">'+countrySelect('phoneCountry','Phone Country Code',form.phoneCountry||'',true,phoneClass,true)+'<label class="field phone-input '+numberClass+'">Phone Number'+requiredMark(true)+'<div class="phone-input"><span class="phone-prefix" id="phone-prefix">+'+h(form.phoneDialCode||'')+'</span><input name="telephone" type="tel" value="'+h(form.telephone||'')+'" inputmode="numeric" autocomplete="tel-national" pattern="[0-9]+" required aria-required="true" aria-describedby="phone-limit"></div><span class="field-note" id="phone-limit"></span></label></div>'
}
function assetRows(){return visitorDraft.assets.map((asset,index)=>'<div class="asset-row" data-asset-row="'+index+'">'+field('assetType','Asset Type',asset.assetType,'text',true)+field('description','Description',asset.description)+field('serialNumber','Serial Number',asset.serialNumber,'text',true)+'<button type="button" class="secondary-button" data-remove-asset="'+index+'">Remove</button></div>').join('')}
function validateScreeningFile(file){if(file.type&&file.type!=='application/pdf'&&!file.name.toLowerCase().endsWith('.pdf'))throw new Error('Denied Party Screening Results must be a PDF.');if(!file.name.toLowerCase().endsWith('.pdf'))throw new Error('Denied Party Screening Results must use the .pdf extension.');if(file.size<=0||file.size>10485760)throw new Error('The PDF must be between 1 byte and 10 MB.')}
async function uploadScreeningResult(formId,file){validateScreeningFile(file);return api('/api/visitor-forms/'+encodeURIComponent(formId)+'/screening-results',{method:'POST',headers:{'Content-Type':'application/pdf'},body:file})}
async function downloadScreeningResult(formId){try{const response=await fetch('/api/visitor-forms/'+encodeURIComponent(formId)+'/screening-results',{headers:{'X-Visitor-Role':user.id}});if(!response.ok){const data=await response.json();throw new Error(data.error||'The PDF could not be downloaded.')}const blob=await response.blob(),url=URL.createObjectURL(blob),anchor=document.createElement('a');anchor.href=url;anchor.download='Denied Party Screening Results.pdf';anchor.click();URL.revokeObjectURL(url)}catch(reason){toast(reason.message,'error')}}
async function visitorFormPage(main){
  const token=++viewToken
  main.innerHTML='<div class="form-page">'+loadingState('Loading visitor details')+'</div>'
  const formId=location.pathname.split('/').pop()
  try{
    const form=await api('/api/visitor-forms/'+encodeURIComponent(formId))
    if(token!==viewToken)return
    visitorDraft=JSON.parse(JSON.stringify(form))
    const requested=new Set(form.requestedFields||[])
    const requestedClass=name=>requested.has(name)?'requested-field':''
    const requestedBanner=requested.size?'<div class="status-banner"><span>Update: '+[...requested].map(name=>h(REQUEST_FIELD_LABELS[name])).join(', ')+'</span></div>':''
    const existingPdf=form.screeningResult?'<div class="inline-meta"><span>Attached: '+h(form.screeningResult.fileName)+'</span><span>'+h(fmtBytes(form.screeningResult.fileSize))+'</span><button type="button" class="text-button" data-download-pdf="'+h(form.id)+'">Download</button></div>':'<p class="muted small">No PDF attached.</p>'
    const screeningBox=form.visitorType==='External'?'<section class="file-box"><strong>Denied Party Screening Results</strong><p class="small muted">Optional PDF, maximum 10 MB. It is available only to the owning Host and Export Control.</p>'+existingPdf+'<label class="upload-dropzone" for="screening-pdf"><span class="upload-icon" aria-hidden="true">↑</span><span><strong>Attach or Replace PDF</strong><small>Choose a PDF up to 10 MB</small></span><input id="screening-pdf" type="file" accept="application/pdf,.pdf"></label><div id="screening-file-meta" class="inline-meta" aria-live="polite"></div><div id="screening-upload-progress" class="upload-progress hidden" role="progressbar" aria-label="Uploading PDF"><span></span></div><button type="button" class="secondary-button" id="upload-screening-pdf">Upload PDF</button></section>':''
    main.innerHTML='<form id="visitor-form" class="form-page">'+pageHeader('','Visitor Information',form.requestNumber+' · '+label(form.status))+privacyNotice()+requestedBanner+'<p class="required-note"><span class="required-mark">*</span> Required</p><section class="form-section"><div class="name-grid">'+field('firstName','First Name',form.firstName,'text',true,requestedClass('firstName'))+field('middleName','Middle Name',form.middleName,'text',false,requestedClass('middleName'))+field('lastName','Last Name',form.lastName,'text',true,requestedClass('lastName'))+'</div>'+field('designation','Designation/Position Held',form.designation,'text',true,requestedClass('designation'))+countrySelect('citizenship','Citizenship',form.citizenship,true,requestedClass('citizenship'))+field('email','Email Address',form.email,'email',false,requestedClass('email'))+phoneFields(form,requested)+'</section><section class="form-section"><div class="section-span"><h2 class="display">Company Address</h2></div>'+field('companyName','Full Name of Visitor Company',form.companyName,'text',true,requestedClass('companyName'))+field('companyAddress','Address',form.companyAddress,'text',true,requestedClass('companyAddress'))+field('officeCity','City',form.officeCity,'text',true,requestedClass('officeCity'))+countrySelect('officeCountry','Country',form.officeCountry,true,requestedClass('officeCountry'))+'</section><section class="form-section">'+selectField('idType','ID Type',form.idType,[{value:'',label:'Select'},"Driver\'s License",'Passport','Voter ID','Aadhaar Card','PAN Card','Other Government Issued ID'],true,requestedClass('idType'))+'<div id="other-id-field"><label class="field '+h(requestedClass('otherIdType'))+'">Government-Issued ID Type<span class="required-mark" aria-hidden="true"> *</span><input name="otherIdType" type="text" value="'+h(form.otherIdType||'')+'"></label></div></section><section class="form-section single '+requestedClass('assets')+'"><h2 class="display" style="color:var(--title);margin:0">Declared Assets</h2><p class="small muted">A serial number is required for every asset. Security will compare the displayed serial number with the physical asset before approval.</p><div id="asset-rows">'+assetRows()+'</div><button type="button" class="text-button" id="add-asset">Add Asset</button></section>'+screeningBox+'<div class="button-row"><button class="primary-button" type="submit">'+(form.versions.length?'Save Revised Details':'Save Visitor Details')+'</button><a href="/visitor-requests/'+h(form.visitorRequestId)+'" data-route class="secondary-button">Back to Request</a></div></form>'
    document.querySelector('[data-download-pdf]')?.addEventListener('click',event=>downloadScreeningResult(event.currentTarget.dataset.downloadPdf))
    const firstName=document.querySelector('[name="firstName"]'),lastName=document.querySelector('[name="lastName"]');firstName.minLength=2;lastName.minLength=2
    const idType=document.querySelector('[name="idType"]'),otherIdField=document.getElementById('other-id-field'),otherIdInput=document.querySelector('[name="otherIdType"]')
    const toggleOtherId=()=>{const visible=idType.value==='Other Government Issued ID';otherIdField.classList.toggle('hidden',!visible);otherIdInput.required=visible;otherIdInput.setAttribute('aria-required',String(visible));if(!visible)otherIdInput.value=''}
    idType.onchange=toggleOtherId;toggleOtherId()
    const phoneCountry=document.querySelector('[name="phoneCountry"]'),telephone=document.querySelector('[name="telephone"]'),phonePrefix=document.getElementById('phone-prefix'),phoneLimit=document.getElementById('phone-limit')
    const updatePhone=()=>{const selected=COUNTRIES.find(item=>item.name===phoneCountry.value);const dial=selected?.dial||'';const lengths=selected?.lengths||[];const maximum=lengths.length?Math.max(...lengths):15;const minimum=lengths.length?Math.min(...lengths):1;phonePrefix.textContent='+'+dial;telephone.minLength=minimum;telephone.maxLength=maximum;telephone.value=telephone.value.replace(/\D/g,'').slice(0,maximum);const valid=!telephone.value||lengths.includes(telephone.value.length);telephone.setCustomValidity(valid?'':'Enter a valid national phone number length.');phoneLimit.textContent=lengths.length===1?lengths[0]+' digits':lengths.length?minimum+'–'+maximum+' digits':''}
    phoneCountry.onchange=updatePhone;phoneCountry.oninput=updatePhone;telephone.oninput=updatePhone;updatePhone()
    const syncAssets=()=>{document.querySelectorAll('[data-asset-row]').forEach(row=>{const index=Number(row.dataset.assetRow);visitorDraft.assets[index]={id:visitorDraft.assets[index].id,assetType:row.querySelector('[name="assetType"]').value,description:row.querySelector('[name="description"]').value,serialNumber:row.querySelector('[name="serialNumber"]').value}})}
    const redraw=()=>{document.getElementById('asset-rows').innerHTML=assetRows();document.querySelectorAll('[data-remove-asset]').forEach(button=>button.onclick=()=>{syncAssets();visitorDraft.assets.splice(Number(button.dataset.removeAsset),1);redraw()})}
    document.getElementById('add-asset').onclick=()=>{syncAssets();visitorDraft.assets.push({assetType:'',description:'',serialNumber:''});redraw()}
    const screeningInput=document.getElementById('screening-pdf'),screeningMeta=document.getElementById('screening-file-meta'),uploadProgress=document.getElementById('screening-upload-progress')
    if(screeningInput)screeningInput.onchange=()=>{const file=screeningInput.files[0];screeningMeta.textContent=file?file.name+' · '+fmtBytes(file.size):''}
    const uploadButton=document.getElementById('upload-screening-pdf');if(uploadButton)uploadButton.onclick=async event=>{const button=event.currentTarget,file=screeningInput.files[0];if(!file){toast('Select a PDF first.','error');return}button.disabled=true;button.textContent='Uploading...';uploadProgress.classList.remove('hidden');try{await uploadScreeningResult(formId,file);toast('Denied Party Screening Results uploaded.');await render()}catch(reason){button.disabled=false;button.textContent='Upload PDF';uploadProgress.classList.add('hidden');toast(reason.message,'error')}}
    redraw()
    document.getElementById('visitor-form').onsubmit=async event=>{
      event.preventDefault();const button=event.submitter;button.disabled=true;syncAssets();const data=new FormData(event.currentTarget);const payload={assets:visitorDraft.assets},pdf=screeningInput?.files[0]
      for(const name of ['firstName','middleName','lastName','citizenship','designation','companyName','companyAddress','officeCity','officeCountry','phoneCountry','telephone','email','idType','otherIdType'])payload[name]=data.get(name)
      try{if(pdf)validateScreeningFile(pdf);const result=await api('/api/visitor-forms/'+encodeURIComponent(formId)+'/submit',{method:'POST',body:JSON.stringify(payload)});if(pdf)await uploadScreeningResult(formId,pdf);toast('Visitor details saved.');go('/visitor-requests/'+result.id)}catch(reason){button.disabled=false;toast(reason.message,'error')}
    }
  }catch(reason){main.innerHTML='<div class="form-page">'+errorBox(reason.message)+'</div>'}
}

const classificationLabel=value=>label(value)
const classificationTag=value=>value?'<span class="tag '+(value==='Vendor'?'tag-vendor':'tag-visitor')+'">'+h(value)+'</span>':'-'
const badgeTypeTag=value=>value?'<span class="badge-type '+(value.startsWith('Orange')?'badge-orange':'badge-red')+'">'+h(value)+'</span>':'-'
function detailInfo(title,body,open=true){return'<details class="info-card details-card" '+(open?'open':'')+'><summary><h2>'+h(title)+'</h2></summary><div style="margin-top:14px">'+body+'</div></details>'}
function auditCategory(action){
  if(action==='RESCHEDULE')return'Schedule'
  if(action==='EC_REQUEST_DOCUMENTS'||action==='ADDITIONAL_INFORMATION_SUBMITTED')return'Information Request'
  if(action.startsWith('EC_')||action.startsWith('SCREENING_'))return'Export Control'
  if(['VERIFY_ENTRY','CHECK_IN','CHECK_OUT','NO_SHOW'].includes(action))return'Security'
  if(action.startsWith('VISITOR_FORM'))return'Visitor Information'
  return'Request'
}
function auditHistoryWidget(request){
  const categories=[...new Set(request.auditHistory.map(item=>auditCategory(item.action)))].sort()
  const visitors=request.visitors.map((visitor,index)=>({value:visitor.id,label:visitor.fullName==='Visitor Details Pending'?'Visitor '+(index+1):visitor.fullName}))
  const filters='<div class="filter-grid">'+field('auditSearch','Search')+selectField('auditCategory','Event Category','',[{value:'',label:'All Categories'},...categories])+selectField('auditVisitor','Visitor','',[{value:'',label:'All Visitors'},...visitors])+field('auditStart','From Date','','date')+field('auditEnd','To Date','','date')+'</div><div class="button-row"><button type="button" class="secondary-button compact-button" id="clear-audit">Clear Filters</button></div><div id="audit-results" class="audit-list"></div>'
  return detailInfo('Audit History',filters,false)
}
function bindAuditHistory(request){
  const results=document.getElementById('audit-results')
  if(!results)return
  const renderAudit=()=>{
    const query=document.querySelector('[name="auditSearch"]').value.trim().toLowerCase(),category=document.querySelector('[name="auditCategory"]').value,visitorId=document.querySelector('[name="auditVisitor"]').value,start=document.querySelector('[name="auditStart"]').value,end=document.querySelector('[name="auditEnd"]').value,visitor=request.visitors.find(item=>item.id===visitorId)
    const rows=request.auditHistory.filter(item=>{const eventDate=item.createdAt.slice(0,10),visitorMatch=!visitor||item.details.toLowerCase().includes(visitor.fullName.toLowerCase())||item.details.toLowerCase().includes(('Visitor '+visitor.sequence).toLowerCase());return(!query||(item.action+' '+item.details).toLowerCase().includes(query))&&(!category||auditCategory(item.action)===category)&&visitorMatch&&(!start||eventDate>=start)&&(!end||eventDate<=end)})
    const visitRange=fmtDateRange(request.visitDays[0]?.visitDate,request.visitDays.at(-1)?.visitDate)
    results.innerHTML=rows.length?rows.map(item=>{const details=item.details.replace(/Visit date: \d{4}-\d{2}-\d{2}\./gi,'Visit range: '+visitRange+'.');return'<article class="audit-event"><span class="audit-category">'+h(auditCategory(item.action))+'</span><p><strong>'+h(label(item.action))+'</strong><br><span class="small muted">'+h(details)+'</span></p><time class="audit-time">'+h(fmtTime(item.createdAt))+'</time></article>'}).join(''):'<p class="empty">No audit events match these filters.</p>'
  }
  document.querySelectorAll('[name="auditSearch"],[name="auditCategory"],[name="auditVisitor"],[name="auditStart"],[name="auditEnd"]').forEach(input=>input.addEventListener(input.name==='auditSearch'?'input':'change',renderAudit))
  document.getElementById('clear-audit').onclick=()=>{document.querySelectorAll('[name="auditSearch"],[name="auditCategory"],[name="auditVisitor"],[name="auditStart"],[name="auditEnd"]').forEach(input=>{input.value=''});renderAudit()}
  renderAudit()
}
function visitRecordList(visitor,days){
  if(!days.length)return''
  const counts=new Map(),badges=new Set()
  visitor.receptionRecords.forEach(record=>{counts.set(record.status,(counts.get(record.status)||0)+1);if(record.badge)badges.add(record.badge)})
  const statuses=[...counts].map(([status,count])=>'<span>'+chip(status)+' <span class="tiny muted">'+h(count)+' day'+(count===1?'':'s')+'</span></span>').join(' ')
  return'<div class="record"><p class="small"><strong>Visit Range:</strong> '+h(fmtDateRange(days[0].visitDate,days.at(-1).visitDate))+'</p><div class="button-row">'+statuses+'</div>'+(badges.size?'<p class="tiny muted" style="margin-top:8px">Badge ID: '+h([...badges].join(', '))+'</p>':'')+'</div>'
}
function hostCanEditVisitor(request,visitor){
  if(user.role!=='HOST_REQUESTER')return false
  if(request.currentStatus==='PENDING_DOCUMENTATION'&&visitor.status==='REVISION_REQUIRED')return true
  return !request.submittedToExportControl&&['DRAFT','VISITOR_FORM_PENDING','VISITOR_FORM_SUBMITTED','HOST_REVIEW'].includes(request.currentStatus)
}
function visitorDetailRow(visitor,index,days,request){
  const shownId=visitor.idType==='Other Government Issued ID'?visitor.otherIdType:visitor.idType
  const screening=infoField('Screening Decision',visitor.ecDecision?label(visitor.ecDecision):'Pending')+infoField('Person Type',visitor.personType)+infoField('Tag',classificationLabel(visitor.idClassification))+(visitor.ecDecisionReason?infoField('Decision Reason',visitor.ecDecisionReason):'')
  const pdf=request.visitorType==='External'&&visitor.screeningResult&&user.role!=='RECEPTION'?'<p><strong>Denied Party Screening Results:</strong> <button type="button" class="text-button" data-download-pdf="'+h(visitor.id)+'">Download PDF</button></p>':''
  const assets=visitor.assets.length?'<div><strong>Declared Assets:</strong>'+visitor.assets.map(asset=>'<p class="tiny">'+h(asset.assetType)+' · '+h(asset.description||'No Description')+' · Serial Number '+h(asset.serialNumber)+'</p>').join('')+'</div>':infoField('Declared Assets','None')
  const fields=infoField('Full Legal Name',visitor.fullName)+infoField('Designation/Position Held',visitor.designation)+infoField('Citizenship',visitor.citizenship)+infoField('Full Name of Visitor Company',visitor.companyName)+infoField('Address',visitor.companyAddress)+infoField('City',visitor.officeCity)+infoField('Country',visitor.officeCountry)+infoField('ID Type',shownId)+infoField('Email Address',visitor.email)+infoField('Phone Number',visitor.phone)+screening+assets+pdf
  const edit=hostCanEditVisitor(request,visitor)?'<a class="secondary-button compact-button" href="/visitor-forms/'+h(visitor.id)+'" data-route>Edit Details</a>':''
  return'<details class="visitor-detail-row"><summary><div><span class="row-label">Visitor</span><strong>'+h(visitor.fullName||'Visitor '+(index+1))+'</strong><br><span class="tiny muted">'+h(label(visitor.status||'DRAFT'))+'</span></div><div><span class="row-label">Company</span>'+h(visitor.companyName||'Pending')+'</div><div><span class="row-label">Citizenship</span>'+h(visitor.citizenship||'Pending')+'</div><div><span class="row-label">Screening</span>'+chip(visitor.ecDecision||'PENDING')+'</div><div><span class="row-label">Assets</span>'+h(visitor.assets.length)+'</div><span class="visitor-detail-toggle" aria-hidden="true"></span></summary><div class="visitor-detail-body"><div class="visitor-information-grid">'+fields+'</div><div style="margin-top:12px">'+visitRecordList(visitor,days)+'</div>'+(edit?'<div class="button-row" style="margin-top:12px">'+edit+'</div>':'')+'</div></details>'
}
function workflowProgress(request){
  const steps=['Request','Visitor Details','Host Review','Export Control','Reception','Complete']
  const activeByStatus={DRAFT:1,VISITOR_FORM_PENDING:1,VISITOR_FORM_SUBMITTED:2,HOST_REVIEW:2,PENDING_EC_REVIEW:3,EC_REVIEW:3,PENDING_DOCUMENTATION:3,DOCUMENTATION_SUBMITTED:3,EC_RE_REVIEW_REQUIRED:3,APPROVED:4,PARTIALLY_APPROVED:4,VISIT_PROCESS_COMPLETED:5}
  const failed=request.currentStatus==='REJECTED'||request.currentStatus==='CANCELLED'
  const failureIndex=request.currentStatus==='REJECTED'?3:request.submittedToExportControl?4:2
  const active=failed?failureIndex:(activeByStatus[request.currentStatus]??1)
  const complete=request.currentStatus==='VISIT_PROCESS_COMPLETED'
  return'<section class="workflow-progress" aria-labelledby="workflow-progress-title"><div class="workflow-progress-heading"><h2 id="workflow-progress-title">Workflow Progress</h2>'+chip(request.currentStatus)+'</div><ol>'+steps.map((step,index)=>{const state=complete||index<active?'complete':failed&&index===active?'error':index===active?'active':'incomplete';return'<li class="progress-step progress-'+state+'" '+(state==='active'||state==='error'?'aria-current="step"':'')+'><span class="progress-marker" aria-hidden="true"></span><span>'+h(step)+'</span></li>'}).join('')+'</ol></section>'
}
function receptionWorkflow(request,activeVisitor,activeDay,approvedVisitorOptions){
  const queue=request.visitors.filter(visitor=>visitor.ecDecision==='APPROVED').map(visitor=>{const record=visitor.receptionRecords.find(item=>item.visitDayId===activeDay)||visitor.receptionRecords[0],selected=activeVisitor===visitor.id,href='/visitor-requests/'+h(request.id)+'?visitor='+encodeURIComponent(visitor.id)+'&day='+encodeURIComponent(record?.visitDayId||activeDay);return'<a href="'+href+'" data-route class="reception-person '+(selected?'active':'')+'" aria-current="'+(selected?'true':'false')+'"><span><strong>'+h(visitor.fullName)+'</strong><small>'+h(fmtDateRange(request.visitDays[0]?.visitDate,request.visitDays.at(-1)?.visitDate))+'</small></span>'+chip(record?.status||'UPCOMING')+'</a>'}).join('')
  const visitor=request.visitors.find(item=>item.id===activeVisitor)
  const record=visitor?.receptionRecords.find(item=>item.visitDayId===activeDay)
  const activeDate=request.visitDays.find(item=>item.id===activeDay)?.visitDate||''
  const controls='<div class="reception-controls">'+selectField('activeVisitor','Visitor',activeVisitor,approvedVisitorOptions,true)+'<label class="field">Operational Date'+requiredMark(true)+'<input name="activeDate" type="date" value="'+h(activeDate)+'" min="'+h(request.visitDays[0]?.visitDate||'')+'" max="'+h(request.visitDays.at(-1)?.visitDate||'')+'" required aria-required="true"></label><input type="hidden" name="activeDay" value="'+h(activeDay)+'"></div><p class="small"><strong>Visit Range:</strong> '+h(fmtDateRange(request.visitDays[0]?.visitDate,request.visitDays.at(-1)?.visitDate))+'</p>'
  if(!visitor||!record)return'<section class="reception-actions"><div class="reception-queue" aria-label="Approved visitors">'+queue+'</div>'+controls+'<p class="muted small">Select a visitor and visit date.</p></section>'
  const locked=['CHECKED_IN','COMPLETED','NO_SHOW','ENTRY_REJECTED','CANCELLED'].includes(record.status)
  const verificationComplete=locked||record.status==='RECEPTION_VERIFICATION'
  const identity='<label class="verification-check"><input type="checkbox" name="identityConfirmed" '+(record.identityStatus==='APPROVED'?'checked':'')+' '+(verificationComplete?'disabled':'')+'><span><strong>Identity Verified'+requiredMark(true)+'</strong><small class="muted">Confirm that the presented ID matches the approved visitor record.</small></span></label>'
  const assets=visitor.assets.length?(verificationComplete?'<p class="small"><strong>'+visitor.assets.length+' declared asset'+(visitor.assets.length===1?'':'s')+'</strong> · '+h(label(record.assetsStatus))+'</p>':'<label class="verification-check"><input type="checkbox" name="assetsConfirmed"><span><strong>Assets Verified'+requiredMark(true)+'</strong><small class="muted">Compare each displayed serial number with the physical asset, then confirm verification.</small></span></label>'+visitor.assets.map(asset=>'<div class="asset-serial-check"><span><strong>'+h(asset.assetType)+'</strong><small class="muted">'+h(asset.description||'Declared asset')+'</small></span><span><small class="muted">Declared Serial Number</small><strong class="serial-value">'+h(asset.serialNumber)+'</strong></span></div>').join('')):'<p class="small muted">No assets were declared. Asset verification is not required.</p>'
  const verification='<div class="verification-checklist">'+identity+assets+(verificationComplete?(record.verificationRemarks?'<p class="small"><strong>Remarks:</strong> '+h(record.verificationRemarks)+'</p>':''):textareaField('verificationRemarks','Verification Remarks'))+(!verificationComplete?'<div class="button-row"><button class="success-button" data-detail-action="verification-approve">Approve Verification</button><button class="danger-button" data-detail-action="verification-reject">Reject Entry</button></div>':'')+'</div>'
  const ready=record.identityStatus==='APPROVED'&&['APPROVED','NOT_APPLICABLE'].includes(record.assetsStatus)&&record.status==='RECEPTION_VERIFICATION'
  const checkedIn=['CHECKED_IN','COMPLETED'].includes(record.status),checkedOut=record.status==='COMPLETED'
  const badge='<div class="badge-panel"><div><p class="tiny muted" style="margin-bottom:7px">Badge Type</p>'+badgeTypeTag(record.badgeType||visitor.badgeType)+'</div><label class="field">Badge ID'+requiredMark(true)+'<input name="receptionBadge" value="'+h(record.badge||'')+'" maxlength="64" '+(checkedIn?'disabled':'')+'></label></div>'
  const completion='<div class="completion-checks"><label class="completion-check"><input type="checkbox" data-reception-toggle="check-in" '+(checkedIn?'checked disabled':ready?'':'disabled')+'> Checked In</label><label class="completion-check"><input type="checkbox" data-reception-toggle="check-out" '+(checkedOut?'checked disabled':record.status==='CHECKED_IN'?'':'disabled')+'> Checked Out</label></div>'
  const noShow=['UPCOMING','VERIFICATION_IN_PROGRESS'].includes(record.status)&&record.identityStatus!=='APPROVED'&&record.assetsStatus!=='APPROVED'?'<button class="secondary-button" data-detail-action="no-show">Mark as No-Show</button>':''
  return'<section class="reception-actions"><div class="reception-queue" aria-label="Approved visitors">'+queue+'</div>'+controls+verification+(record.status==='ENTRY_REJECTED'?'<div class="error-box"><span>'+h(record.verificationRemarks)+'</span></div>':'')+(record.status!=='ENTRY_REJECTED'?badge+completion:'')+(noShow?'<div class="button-row" style="margin-top:14px">'+noShow+'</div>':'')+'</section>'
}
async function detailPage(main,id){
  const request=await api('/api/visitor-requests/'+encodeURIComponent(id))
  const isHost=user.role==='HOST_REQUESTER',isCompliance=user.role==='EXPORT_CONTROL',isReception=user.role==='RECEPTION'
  const reviewStatuses=['PENDING_EC_REVIEW','DOCUMENTATION_SUBMITTED','EC_RE_REVIEW_REQUIRED']
  const blank={value:'',label:'Select'}
  const query=new URLSearchParams(location.search)
  const approvedVisitors=request.visitors.filter(visitor=>visitor.ecDecision==='APPROVED')
  const requestedVisitor=query.get('visitor'),requestedDay=query.get('day'),today=istNowParts().date
  const activeVisitor=request.visitors.some(item=>item.id===requestedVisitor&&(!isReception||item.ecDecision==='APPROVED'))?requestedVisitor:(isReception?approvedVisitors[0]?.id||'':'')
  const activeDay=request.visitDays.some(item=>item.id===requestedDay)?requestedDay:(isReception?(request.visitDays.find(item=>item.visitDate===today)||request.visitDays[0])?.id||'':'')
  const visitorOptions=[blank,...request.visitors.map((visitor,index)=>({value:visitor.id,label:visitor.fullName==='Visitor Details Pending'?'Visitor '+(visitor.sequence||index+1):visitor.fullName}))]
  const approvedVisitorOptions=[blank,...approvedVisitors.map((visitor,index)=>({value:visitor.id,label:visitor.fullName==='Visitor Details Pending'?'Visitor '+(visitor.sequence||index+1):visitor.fullName}))]
  let actions=''
  if(isCompliance&&reviewStatuses.includes(request.currentStatus)){const visitorChecks=request.visitors.map((visitor,index)=>'<label class="selection-card"><input type="checkbox" name="ecVisitor" value="'+h(visitor.id)+'"><span><strong>'+h(visitor.fullName==='Visitor Details Pending'?'Visitor '+(index+1):visitor.fullName)+'</strong><small>'+h(visitor.companyName||'Company Pending')+'</small></span>'+chip(visitor.ecDecision||'PENDING')+(visitor.idClassification?'<span class="tag '+(visitor.idClassification==='Vendor'?'tag-vendor':'tag-visitor')+'">'+h(visitor.idClassification)+'</span>':'')+'</label>').join('');actions='<section class="review-box"><div class="panel-heading"><h2>Export Control Review</h2><div class="button-row"><button class="text-button" type="button" data-select-all-ec>Select All</button><button class="text-button" type="button" data-clear-ec>Clear</button></div></div><p class="required-note"><span class="required-mark">*</span> Select at least one visitor and one visitor tag.</p><div class="selection-grid" role="group" aria-label="Visitors Selected for Screening">'+visitorChecks+'</div><p class="small"><strong>Visitor Tag<span class="required-mark"> *</span></strong></p><div class="classification-grid" role="radiogroup" aria-label="Visitor Tag">'+[['Vendor','#f28c28'],['Visitor','#9F0000']].map(item=>'<label class="classification"><input type="radio" name="classification" value="'+item[0]+'"><span class="swatch" style="background:'+item[1]+'"></span>'+h(item[0])+'</label>').join('')+'</div><div class="button-row"><button class="success-button" data-detail-action="approve">Approve Selected</button><button class="primary-button" data-detail-action="request-info">Request Information</button><button class="danger-button" data-detail-action="reject">Reject Selected</button></div></section>'}
  if(isReception&&['APPROVED','PARTIALLY_APPROVED'].includes(request.currentStatus))actions=receptionWorkflow(request,activeVisitor,activeDay,approvedVisitorOptions)
  if(isHost){
    const hostButtons=[]
    const receptionStatuses=request.visitors.flatMap(visitor=>visitor.receptionRecords.map(record=>record.status))
    const receptionStarted=receptionStatuses.some(status=>['VERIFICATION_IN_PROGRESS','RECEPTION_VERIFICATION','ENTRY_REJECTED','CHECKED_IN','COMPLETED','NO_SHOW'].includes(status))
    const visitStarted=receptionStatuses.some(status=>['CHECKED_IN','COMPLETED'].includes(status))
    if(request.currentStatus==='VISITOR_FORM_SUBMITTED')hostButtons.push('<button class="primary-button" data-detail-action="host-review">Save</button>')
    if(request.currentStatus==='HOST_REVIEW')hostButtons.push('<button class="primary-button" data-detail-action="send-to-ec">Send to Export Control</button>')
    const schedulingAllowed=['DRAFT','VISITOR_FORM_PENDING','VISITOR_FORM_SUBMITTED','HOST_REVIEW','APPROVED','PARTIALLY_APPROVED'].includes(request.currentStatus)
    if(schedulingAllowed){if(!receptionStarted)hostButtons.push('<button class="secondary-button" data-detail-action="reschedule">Reschedule</button>');if(!visitStarted)hostButtons.push('<button class="danger-button" data-detail-action="cancel">Cancel Request</button>')}
    actions=hostButtons.length?'<div class="button-row" style="margin-bottom:24px">'+hostButtons.join('')+'</div>':''
  }
  const contractorFields=request.visitorType==='External'?infoField('Facilities Contractor',request.faculty?'Yes':'No')+infoField('Gas Turbine Research Establishment Contractor',request.gtr?'Yes':'No'):''
  const requestFields=infoField('Request Number',request.requestNumber,true)+infoField('Number of Visitors',request.visitorCount)+infoField('Site/Facility',request.visitingSite)+infoField('Visit Range',fmtDateRange(request.visitDays[0]?.visitDate,request.visitDays.at(-1)?.visitDate))+infoField('Purpose of Visit',request.visitPurposeType)+infoField('Brief Description on Visit',request.purpose)+infoField('Areas to Visit',request.areasToVisit)+infoField('Main Host',request.mainHostName)+infoField('Host Department',request.hostDepartment)+infoField('Escorting Host',request.escortingHostName)+contractorFields+(request.cancellationReason?infoField('Cancellation Reason',request.cancellationReason):'')
  const visitorIndex='<div class="visitor-list-index" aria-hidden="true"><span>Visitor</span><span>Company</span><span>Citizenship</span><span>Screening</span><span>Assets</span><span>Details</span></div>'
  const visitorDetails='<section class="panel visitor-details-widget"><div class="panel-heading"><h2>Visitor Index</h2><span class="small muted">'+h(request.visitorCount)+' Total</span></div>'+visitorIndex+'<div class="visitor-detail-list">'+request.visitors.map((visitor,index)=>visitorDetailRow(visitor,index,request.visitDays,request)).join('')+'</div></section>'
  const screening=isCompliance?detailInfo('Screening Remarks','<div class="form-section single">'+selectField('screeningVisitor','Visitor','',visitorOptions,true)+textareaField('screeningRemark','Remark','',true)+'<button class="primary-button" data-detail-action="add-screening-remark">Add Remark</button></div>'+recordList(request.screeningRemarks,item=>'<div class="record"><p><strong>'+h(item.visitorName)+':</strong> '+h(item.remark)+'</p><p class="tiny muted">'+h(fmtTime(item.createdAt))+'</p></div>','No screening remarks.'),false):''
  const histories=!isReception?'<div class="detail-stack">'+auditHistoryWidget(request)+'</div>':''
  main.innerHTML='<a href="/visitor-requests" data-route class="back-link link">← Back to Requests</a>'+pageHeader('','Request Details',request.requestNumber,chip(request.currentStatus))+privacyNotice()+workflowProgress(request)+actions+'<section class="info-card request-overview"><h2>Request Information</h2><div class="request-field-grid">'+requestFields+'</div></section>'+visitorDetails+'<div class="detail-stack" style="margin-top:16px">'+screening+histories+'</div>'
  bindDetailActions(request)
  bindReceptionToggles(request)
  bindAuditHistory(request)
  document.querySelector('[data-select-all-ec]')?.addEventListener('click',()=>document.querySelectorAll('[name="ecVisitor"]').forEach(item=>{item.checked=true}))
  document.querySelector('[data-clear-ec]')?.addEventListener('click',()=>document.querySelectorAll('[name="ecVisitor"]').forEach(item=>{item.checked=false}))
  document.querySelectorAll('[data-download-pdf]').forEach(button=>button.addEventListener('click',()=>downloadScreeningResult(button.dataset.downloadPdf)))
  const receptionVisitor=document.querySelector('[name="activeVisitor"]'),receptionDay=document.querySelector('[name="activeDay"]'),receptionDate=document.querySelector('[name="activeDate"]')
  const updateReceptionVisitor=()=>{if(receptionVisitor?.value&&receptionDay?.value)go('/visitor-requests/'+request.id+'?visitor='+encodeURIComponent(receptionVisitor.value)+'&day='+encodeURIComponent(receptionDay.value))}
  const updateReceptionDate=()=>{const day=request.visitDays.find(item=>item.visitDate===receptionDate?.value);if(receptionVisitor?.value&&day)go('/visitor-requests/'+request.id+'?visitor='+encodeURIComponent(receptionVisitor.value)+'&day='+encodeURIComponent(day.id))}
  if(receptionVisitor)receptionVisitor.onchange=updateReceptionVisitor
  if(receptionDate)receptionDate.onchange=updateReceptionDate
}

function chosenClassification(){return document.querySelector('[name="classification"]:checked')?.value||''}
function chosenEcVisitors(){return[...document.querySelectorAll('[name="ecVisitor"]:checked')].map(item=>item.value)}
function chosenVisitor(){return document.querySelector('[name="activeVisitor"]')?.value||''}
function chosenDay(){return document.querySelector('[name="activeDay"]')?.value||''}
function istParts(value){const parts=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(value)).filter(item=>item.type!=='literal').map(item=>[item.type,item.value]));return{date:parts.year+'-'+parts.month+'-'+parts.day,time:parts.hour+':'+parts.minute}}
async function actionRequest(request,action,extra={}){await api('/api/visitor-requests/'+encodeURIComponent(request.id)+'/actions',{method:'POST',body:JSON.stringify({action,visitorFormId:chosenVisitor(),visitDayId:chosenDay(),...extra})});toast('Request updated.');await render()}
function requireClassification(){const value=chosenClassification();if(!value)throw new Error('Select Vendor or Visitor.');return value}
function requireEcVisitors(){const values=chosenEcVisitors();if(!values.length)throw new Error('Select at least one visitor.');return values}
function requireReceptionSelection(){const visitorFormId=chosenVisitor(),visitDayId=chosenDay();if(!visitorFormId||!visitDayId)throw new Error('Select a visitor and visit date.');return{visitorFormId,visitDayId}}
function bindDetailActions(request){
  document.querySelectorAll('[data-detail-action]').forEach(button=>button.onclick=async()=>{
    const action=button.dataset.detailAction
    try{
      if(action==='host-review'){modal('Save Host Review','<p class="small">Confirm that every visitor form has been reviewed.</p>','Save',()=>actionRequest(request,'host-review'));return}
      if(action==='send-to-ec'){modal('Send to Export Control','<p class="small">The request will be locked for Export Control review.</p>','Send',()=>actionRequest(request,'send-to-ec'));return}
      if(action==='reschedule'){
        const start=istParts(request.visitStart),end=istParts(request.visitEnd),now=istNowParts()
        modal('Reschedule Visit','<div class="schedule-grid">'+field('newStartDate','Start Date',start.date,'date',true)+field('newStartTime','Start Time',start.time,'time',true)+field('newEndDate','End Date',end.date,'date',true)+field('newEndTime','End Time',end.time,'time',true)+'</div>'+textareaField('rescheduleReason','Reason') ,'Reschedule',()=>{const values={startDate:document.querySelector('[name="newStartDate"]').value,startTime:document.querySelector('[name="newStartTime"]').value,endDate:document.querySelector('[name="newEndDate"]').value,endTime:document.querySelector('[name="newEndTime"]').value,reason:document.querySelector('[name="rescheduleReason"]').value};return actionRequest(request,'reschedule',values)})
        const startDate=document.querySelector('[name="newStartDate"]'),startTime=document.querySelector('[name="newStartTime"]'),endDate=document.querySelector('[name="newEndDate"]'),endTime=document.querySelector('[name="newEndTime"]')
        const updateLimits=()=>{startDate.min=now.date;endDate.min=startDate.value||now.date;startTime.min=startDate.value===now.date?now.time:'';if(endDate.value<startDate.value)endDate.value=startDate.value;endTime.min=endDate.value===startDate.value?startTime.value:''}
        ;[startDate,startTime,endDate,endTime].forEach(input=>input.addEventListener('change',updateLimits));updateLimits()
        return
      }
      if(action==='cancel'){modal('Cancel Request',textareaField('cancelReason','Cancellation Reason','',true),'Cancel Request',()=>actionRequest(request,'cancel',{reason:document.querySelector('[name="cancelReason"]').value}),'danger');return}
      if(action==='approve'){const visitorFormIds=requireEcVisitors(),classification=requireClassification();modal('Approve Selected Visitors','<p class="small">Approve '+visitorFormIds.length+' selected visitor'+(visitorFormIds.length===1?'':'s')+'.</p>'+textareaField('approvalRemark','Approval Remarks'),'Approve Selected',()=>actionRequest(request,'ec-approve',{visitorFormIds,comment:document.querySelector('[name="approvalRemark"]').value,idClassification:classification}),'success');return}
      if(action==='request-info'){
        const fields=Object.entries(REQUEST_FIELD_LABELS).map(item=>'<label class="check-row"><input type="checkbox" name="informationField" value="'+h(item[0])+'"> '+h(item[1])+'</label>').join('')
        modal('Request Information',selectField('informationVisitor','Visitor','',[{value:'',label:'Select'},...request.visitors.map((visitor,index)=>({value:visitor.id,label:visitor.fullName==='Visitor Details Pending'?'Visitor '+(index+1):visitor.fullName}))],true)+'<div class="checkbox-grid">'+fields+'</div>'+textareaField('informationComment','Instructions','',true),'Send Request',()=>actionRequest(request,'ec-request-documents',{visitorFormId:document.querySelector('[name="informationVisitor"]').value,fields:[...document.querySelectorAll('[name="informationField"]:checked')].map(item=>item.value),comment:document.querySelector('[name="informationComment"]').value}));return
      }
      if(action==='reject'){const visitorFormIds=requireEcVisitors(),classification=requireClassification();modal('Reject Selected Visitors',textareaField('rejectionReason','Rejection Reason','',true),'Reject Selected',()=>actionRequest(request,'ec-reject',{visitorFormIds,reason:document.querySelector('[name="rejectionReason"]').value,idClassification:classification}),'danger');return}
      if(action==='add-screening-remark'){button.disabled=true;await actionRequest(request,'ec-add-remark',{visitorFormId:document.querySelector('[name="screeningVisitor"]').value,remark:document.querySelector('[name="screeningRemark"]').value});return}
      const selection=requireReceptionSelection()
      const visitor=request.visitors.find(item=>item.id===selection.visitorFormId)
      if(action==='verification-approve'){const identityConfirmed=document.querySelector('[name="identityConfirmed"]')?.checked===true,assetsConfirmed=visitor.assets.length?document.querySelector('[name="assetsConfirmed"]')?.checked===true:true,remarks=document.querySelector('[name="verificationRemarks"]')?.value||'';if(!identityConfirmed)throw new Error('Confirm identity verification.');if(visitor.assets.length&&!assetsConfirmed)throw new Error('Confirm asset verification.');modal('Approve Verification','<p class="small">Approve identity'+(visitor.assets.length?' and '+visitor.assets.length+' declared asset'+(visitor.assets.length===1?'':'s'):'')+' for <strong>'+h(visitor.fullName)+'</strong>.</p>','Approve',()=>actionRequest(request,'verify-entry',{...selection,decision:'APPROVE',identityConfirmed,assetsConfirmed,remarks}),'success');return}
      if(action==='verification-reject'){const remarks=document.querySelector('[name="verificationRemarks"]')?.value.trim()||'';if(!remarks)throw new Error('Enter remarks before rejecting entry.');modal('Reject Entry','<p class="small">This rejection is final for the selected visitor and visit date.</p><p class="small"><strong>Remarks:</strong> '+h(remarks)+'</p>','Reject Entry',()=>actionRequest(request,'verify-entry',{...selection,decision:'REJECT',remarks}),'danger');return}
      if(action==='no-show'){modal('Mark as No-Show','<p class="small">'+h(visitor.fullName)+' will be recorded as a no-show within '+h(fmtDateRange(request.visitDays[0]?.visitDate,request.visitDays.at(-1)?.visitDate))+'.</p>','Mark as No-Show',()=>actionRequest(request,'no-show',selection));return}
    }catch(reason){button.disabled=false;toast(reason.message,'error')}
  })
}

function bindReceptionToggles(request){
  document.querySelectorAll('[data-reception-toggle]').forEach(checkbox=>checkbox.onchange=()=>{
    if(!checkbox.checked)return
    checkbox.checked=false
    try{
      const selection=requireReceptionSelection(),visitor=request.visitors.find(item=>item.id===selection.visitorFormId)
      if(checkbox.dataset.receptionToggle==='check-in'){
        const badge=document.querySelector('[name="receptionBadge"]')?.value.trim()||''
        if(!badge)throw new Error('Enter the badge ID before check-in.')
        modal('Check in visitor','<p class="small">Assign <strong>'+h(visitor.badgeType)+'</strong> badge <strong>'+h(badge)+'</strong> to '+h(visitor.fullName)+'.</p>','Check in',()=>actionRequest(request,'check-in',{...selection,badgeNumber:badge}),'success')
      }else{
        modal('Check out visitor','<p class="small">Confirm badge return and departure for '+h(visitor.fullName)+'.</p>','Check out',()=>actionRequest(request,'check-out',selection))
      }
    }catch(reason){toast(reason.message,'error')}
  })
}

async function pendingPage(main){const data=await api('/api/visitor-requests');const pending=data.items.filter(item=>['VISITOR_FORM_PENDING','VISITOR_FORM_SUBMITTED','HOST_REVIEW','PENDING_EC_REVIEW','PENDING_DOCUMENTATION','DOCUMENTATION_SUBMITTED','EC_RE_REVIEW_REQUIRED'].includes(item.currentStatus));main.innerHTML=pageHeader('','Pending Actions')+'<section class="panel">'+requestTable(pending)+'</section>'}
async function receptionPage(main,asDashboard=false){
  const data=await api('/api/reception/dashboard')
  const view=new URLSearchParams(location.search).get('view')||''
  const filters={today:item=>item.scheduledToday,expected:item=>['UPCOMING','VERIFICATION_IN_PROGRESS','RECEPTION_VERIFICATION'].includes(item.status),inside:item=>item.status==='CHECKED_IN','checked-out':item=>item.status==='COMPLETED',rejected:item=>item.status==='ENTRY_REJECTED','no-show':item=>item.status==='NO_SHOW'}
  const filterNames={today:"Today's Visitors",expected:'Expected',inside:'Currently Inside','checked-out':"Today's Checked Out",rejected:"Today's Rejected",'no-show':"Today's No-Shows"}
  const activeView=filters[view]?view:''
  const items=activeView?data.items.filter(filters[activeView]):data.items
  const base=asDashboard?'/dashboard':'/reception'
  main.innerHTML=pageHeader('',asDashboard?'Security/Reception':'Reception Dashboard','','<div class="button-row"><a href="/reports" data-route class="primary-button">Open Reports</a><button class="secondary-button" data-render>Refresh</button></div>')+summaryCards([["Today's Visitors",data.todaysVisitors,base+'?view=today'],['Expected',data.expected,base+'?view=expected'],['Currently Inside',data.currentlyInside,base+'?view=inside'],["Today's Checked Out",data.checkedOut,base+'?view=checked-out'],["Today's Rejected",data.rejected,base+'?view=rejected'],["Today's No-Shows",data.noShow,base+'?view=no-show']])+(activeView?'<div class="status-banner"><span><strong>'+h(items.length)+'</strong> matching visitor'+(items.length===1?'':'s')+' · '+h(filterNames[activeView])+'</span><a href="'+base+'" data-route class="link">Clear Filters</a></div>':'')+'<section class="panel"><div class="panel-heading"><h2>Visitor Index</h2><span class="small muted" id="reception-count">'+h(items.length)+' Records</span></div><label class="field" style="display:block;margin:14px 0;width:min(100%,420px)">Search Visitors<input id="reception-search" type="search" placeholder="Name, company, request, asset, badge, or status"></label><div id="reception-results">'+receptionTable(items)+'</div></section>'
  document.getElementById('reception-search').oninput=event=>{const query=event.currentTarget.value.trim().toLowerCase();const matches=items.filter(item=>[item.visitorName,item.company,item.badge,item.requestNumber,item.mainHost,item.escort,item.personType,item.status,item.identityStatus,item.assetsStatus,...(item.assets||[]).flatMap(asset=>[asset.assetType,asset.description,asset.serialNumber])].some(value=>String(value||'').toLowerCase().includes(query)));document.getElementById('reception-count').textContent=matches.length+' Record'+(matches.length===1?'':'s');document.getElementById('reception-results').innerHTML=receptionTable(matches)}
}
function receptionTable(items){
  if(!items.length)return emptyState('No matching visitors','No approved visitor records match the selected view or search.')
  const link=item=>'/visitor-requests/'+h(item.requestId)+'?visitor='+encodeURIComponent(item.visitorFormId)+'&day='+encodeURIComponent(item.visitDayId)
  const assetText=item=>(item.assets||[]).length?item.assets.length+' · '+item.assets.map(asset=>asset.assetType).join(', '):'None'
  const desktop='<div class="table-wrap reception-desktop"><table class="data-table compact-table"><thead><tr><th scope="col">Request Number</th><th scope="col">Visitor</th><th scope="col">Company</th><th scope="col">Host and Escort</th><th scope="col">Person Type</th><th scope="col">Visit Range</th><th scope="col">ID Type</th><th scope="col">Assets</th><th scope="col">Badge Type</th><th scope="col">Badge ID</th><th scope="col">Status</th><th scope="col"></th></tr></thead><tbody>'+items.map(item=>'<tr><td class="strong link">'+h(item.requestNumber)+'</td><td class="strong">'+h(item.visitorName)+'</td><td>'+h(item.company)+'</td><td>'+h(item.mainHost+(item.escort?' / '+item.escort:''))+'</td><td>'+h(item.personType)+'</td><td><strong>'+h(fmtDateRange(item.visitStartDate,item.visitEndDate))+'</strong></td><td>'+h(item.idType||'-')+'</td><td>'+h(assetText(item))+'</td><td>'+badgeTypeTag(item.badgeType)+'</td><td class="nowrap"><strong>'+h(item.badge||'-')+'</strong></td><td>'+chip(item.status)+'</td><td><a href="'+link(item)+'" data-route class="primary-button compact-button">Manage</a></td></tr>').join('')+'</tbody></table></div>'
  const mobile='<div class="mobile-reception">'+items.map(item=>'<article class="mobile-reception-card"><div class="panel-heading"><div><strong>'+h(item.visitorName)+'</strong><p class="tiny muted">'+h(item.company)+'</p></div>'+chip(item.status)+'</div><dl><div><dt>Visit Range</dt><dd>'+h(fmtDateRange(item.visitStartDate,item.visitEndDate))+'</dd></div><div><dt>Person Type</dt><dd>'+h(item.personType)+'</dd></div><div><dt>ID Type</dt><dd>'+h(item.idType||'-')+'</dd></div><div><dt>Assets</dt><dd>'+h(assetText(item))+'</dd></div><div><dt>Badge Type</dt><dd>'+badgeTypeTag(item.badgeType)+'</dd></div><div><dt>Badge ID</dt><dd class="nowrap">'+h(item.badge||'-')+'</dd></div></dl><a href="'+link(item)+'" data-route class="primary-button wide" style="display:block;text-align:center;margin-top:14px">Manage Visitor</a></article>').join('')+'</div>'
  return desktop+mobile
}

function collapseAnalyticsRows(rows){
  const groups=new Map(),today=istNowParts().date,priority=row=>row.receptionStatus==='CHECKED_IN'?500:row.visitDate===today?400:['COMPLETED','NO_SHOW','ENTRY_REJECTED'].includes(row.receptionStatus)?300:row.receptionStatus==='RECEPTION_VERIFICATION'?200:100
  ;[...rows].sort((a,b)=>a.visitDate.localeCompare(b.visitDate)).forEach(row=>{const key=row.requestId+'|'+row.visitorFormId,current=groups.get(key),candidate={...row,visitStartDate:row.requestVisitStartDate,visitEndDate:row.requestVisitEndDate,openVisitDayId:row.visitDayId,_priority:priority(row)};if(!current||candidate._priority>current._priority||candidate._priority===current._priority&&candidate._priority>=300&&row.visitDate>current.visitDate)groups.set(key,candidate)})
  groups.forEach(item=>delete item._priority)
  return[...groups.values()]
}
function analyticsTable(rows){
  if(!rows.length)return emptyState('No matching records','Adjust or clear the filters to see additional visitor records.')
  const desktop='<div class="table-wrap desktop-only"><table class="data-table compact-table"><thead><tr><th scope="col">Visitor</th><th scope="col">Visit Range</th><th scope="col">Site</th><th scope="col">Request Number</th><th scope="col">Request Status</th><th scope="col">Screening</th><th scope="col">Reception</th><th scope="col">Identity</th><th scope="col">Assets</th><th scope="col">Badge ID</th><th scope="col"></th></tr></thead><tbody>'+rows.map(row=>'<tr><td class="strong">'+h(row.visitor||'Visitor Details Pending')+'<br><span class="tiny muted">'+h(row.company)+'</span></td><td>'+h(fmtDateRange(row.visitStartDate,row.visitEndDate))+'</td><td>'+h(row.site)+'</td><td class="strong nowrap">'+h(row.requestNumber)+'</td><td>'+chip(row.status)+'</td><td>'+chip(row.screeningDecision||'PENDING')+'</td><td>'+chip(row.receptionStatus)+'</td><td>'+chip(row.identityStatus)+'</td><td>'+chip(row.assetsStatus)+'<br><span class="tiny muted">'+h(row.assetCount?row.assetSummary:'None Declared')+'</span></td><td class="nowrap">'+h(row.badgeId||'-')+'</td><td><a href="/visitor-requests/'+h(row.requestId)+'?visitor='+encodeURIComponent(row.visitorFormId)+'&day='+encodeURIComponent(row.openVisitDayId)+'" data-route class="link">Open</a></td></tr>').join('')+'</tbody></table></div>'
  const mobile='<div class="mobile-records">'+rows.map(row=>'<article class="mobile-record"><div class="panel-heading"><strong>'+h(row.visitor||'Visitor Details Pending')+'</strong>'+chip(row.receptionStatus)+'</div><dl><div><dt>Request Number</dt><dd>'+h(row.requestNumber)+'</dd></div><div><dt>Request Status</dt><dd>'+h(label(row.status))+'</dd></div><div><dt>Visit Range</dt><dd>'+h(fmtDateRange(row.visitStartDate,row.visitEndDate))+'</dd></div><div><dt>Site</dt><dd>'+h(row.site)+'</dd></div><div><dt>Screening</dt><dd>'+h(label(row.screeningDecision||'PENDING'))+'</dd></div><div><dt>Identity</dt><dd>'+h(label(row.identityStatus))+'</dd></div><div><dt>Assets</dt><dd>'+h(row.assetCount?row.assetSummary:'None Declared')+'</dd></div><div><dt>Badge ID</dt><dd class="nowrap">'+h(row.badgeId||'-')+'</dd></div></dl><a href="/visitor-requests/'+h(row.requestId)+'?visitor='+encodeURIComponent(row.visitorFormId)+'&day='+encodeURIComponent(row.openVisitDayId)+'" data-route class="primary-button compact-button">Open Record</a></article>').join('')+'</div>'
  return desktop+mobile
}
async function analyticsPage(main,title='Visitor Analytics'){
  const hostHistory=user.role==='HOST_REQUESTER',data=await api('/api/analytics'),initialStatus=new URLSearchParams(location.search).get('status')||''
  const historyStatuses=new Set(['APPROVED','PARTIALLY_APPROVED','REJECTED','CANCELLED','VISIT_PROCESS_COMPLETED'])
  const sourceRows=hostHistory?data.rows.filter(row=>historyStatuses.has(row.status)):data.rows
  const unique=value=>[...new Set(sourceRows.map(row=>row[value]).filter(Boolean))].sort()
  const blank={value:'',label:'All'}
  const filters='<div class="filter-grid">'+field('analyticsSearch','Search')+field('analyticsDate','Visit Date','','date')+selectField('analyticsStatus','Request Status',initialStatus,[blank,...unique('status').map(value=>({value,label:value?label(value):'All'}))])+selectField('analyticsScreening','Screening Status','',[blank,...unique('screeningDecision').map(value=>({value,label:label(value)}))])+selectField('analyticsReception','Reception Status','',[blank,...unique('receptionStatus').map(value=>({value,label:label(value)}))])+selectField('analyticsIdentity','Identity Status','',[blank,...unique('identityStatus').map(value=>({value,label:label(value)}))])+selectField('analyticsAssets','Assets','',[blank,{value:'DECLARED',label:'Declared'},{value:'NONE',label:'None Declared'},{value:'VERIFIED',label:'Verified'},{value:'REJECTED',label:'Rejected'}])+selectField('analyticsSite','Site','',[blank,...unique('site')])+selectField('analyticsPersonType','Person Type','',[blank,...unique('personType')])+'</div><div class="button-row"><button type="button" class="secondary-button" id="clear-analytics">Clear Filters</button></div>'
  const roleTitle=hostHistory?'Visitor History':user.role==='RECEPTION'?'Security Reports':'Export Control Reports'
  main.innerHTML=pageHeader('',title||roleTitle,hostHistory?'Your completed, approved, rejected, and cancelled visitors with date-level filtering.':'Visitor-level counts with compact visit ranges and day-specific filtering.','<div class="button-row"><button class="secondary-button" data-export="csv">Export CSV</button><button class="primary-button" data-export="xlsx">Export XLSX</button></div>')+privacyNotice()+'<section class="panel">'+filters+'<div id="analytics-chips" class="filter-chipset analytics-filter-chips" aria-live="polite"></div><div id="analytics-summary"></div><h2 class="table-section-heading">Visitor Index</h2><div id="analytics-results" class="analytics-results"></div></section>'
  const values=()=>({q:document.querySelector('[name="analyticsSearch"]').value.trim(),date:document.querySelector('[name="analyticsDate"]').value,status:document.querySelector('[name="analyticsStatus"]').value,screening:document.querySelector('[name="analyticsScreening"]').value,reception:document.querySelector('[name="analyticsReception"]').value,identity:document.querySelector('[name="analyticsIdentity"]').value,assets:document.querySelector('[name="analyticsAssets"]').value,site:document.querySelector('[name="analyticsSite"]').value,personType:document.querySelector('[name="analyticsPersonType"]').value,history:hostHistory?'1':''})
  const filtered=()=>{const filter=values(),query=filter.q.toLowerCase();return sourceRows.filter(row=>(!query||[row.requestNumber,row.visitor,row.company,row.host,row.hostDepartment,row.badgeId,row.assetSummary].some(value=>String(value||'').toLowerCase().includes(query)))&&(!filter.date||row.visitDate===filter.date)&&(!filter.status||row.status===filter.status)&&(!filter.screening||row.screeningDecision===filter.screening)&&(!filter.reception||row.receptionStatus===filter.reception)&&(!filter.identity||row.identityStatus===filter.identity)&&(!filter.site||row.site===filter.site)&&(!filter.personType||row.personType===filter.personType)&&(!filter.assets||(filter.assets==='DECLARED'?row.assetCount>0:filter.assets==='NONE'?row.assetCount===0:filter.assets==='VERIFIED'?row.assetCount>0&&row.assetsStatus==='APPROVED':row.assetsStatus==='REJECTED')))}
  const filterMeta={q:['Search','analyticsSearch'],date:['Visit Date','analyticsDate'],status:['Request Status','analyticsStatus'],screening:['Screening','analyticsScreening'],reception:['Reception','analyticsReception'],identity:['Identity','analyticsIdentity'],assets:['Assets','analyticsAssets'],site:['Site','analyticsSite'],personType:['Person Type','analyticsPersonType']}
  const refresh=()=>{const filter=values(),dailyRows=filtered(),rows=collapseAnalyticsRows(dailyRows),visitors=new Set(dailyRows.map(row=>row.visitorFormId)),requests=new Set(dailyRows.map(row=>row.requestId)),assetVisitors=new Set(dailyRows.filter(row=>row.assetCount>0).map(row=>row.visitorFormId));document.getElementById('analytics-summary').innerHTML=summaryCards([['Matching Visitors',visitors.size],['Matching Requests',requests.size],['Checked In',new Set(dailyRows.filter(row=>row.receptionStatus==='CHECKED_IN').map(row=>row.visitorFormId)).size],['Assets Declared',assetVisitors.size]]);document.getElementById('analytics-results').innerHTML=analyticsTable(rows);document.getElementById('analytics-chips').innerHTML=Object.entries(filterMeta).filter(([key])=>filter[key]).map(([key,meta])=>filterChip(meta[0]+': '+(key==='status'||key==='screening'||key==='reception'||key==='identity'?label(filter[key]):filter[key]),meta[1])).join('');document.querySelectorAll('[data-clear-filter]').forEach(button=>button.onclick=()=>{document.querySelector('[name="'+button.dataset.clearFilter+'"]').value='';refresh()})}
  document.querySelectorAll('.filter-grid input,.filter-grid select').forEach(input=>input.addEventListener(input.tagName==='INPUT'&&input.type==='text'?'input':'change',refresh))
  document.getElementById('clear-analytics').onclick=()=>{document.querySelectorAll('.filter-grid input,.filter-grid select').forEach(input=>{input.value=''});refresh()}
  document.querySelectorAll('[data-export]').forEach(button=>button.onclick=()=>downloadExport(button.dataset.export,values()))
  refresh()
}
async function downloadExport(format,filters={}){try{const query=new URLSearchParams(Object.entries(filters).filter(item=>item[1])).toString(),response=await fetch('/api/analytics/export.'+format+(query?'?'+query:''),{headers:{'X-Visitor-Role':user.id}});if(!response.ok)throw new Error('Export could not be generated.');const blob=await response.blob(),url=URL.createObjectURL(blob),anchor=document.createElement('a');anchor.href=url;anchor.download='visitor-analytics.'+format;anchor.click();URL.revokeObjectURL(url)}catch(reason){toast(reason.message,'error')}}
async function render(){
  closeModal();const path=location.pathname
  const token=++viewToken
  if(!user){if(path!=='/login')sessionStorage.setItem('visitor.destination',path+location.search);renderLogin();return}
  if(path==='/login'){go('/dashboard');return}
  const redirects={'/my-visitors':'/visitor-requests','/export-control':'/reports','/reception':'/dashboard','/todays-visits':'/dashboard'}
  if(redirects[path]){history.replaceState({},'',redirects[path]+location.search);await render();return}
  shell();const main=document.getElementById('page')
  try{
    if(path.startsWith('/visitor-forms/')){if(user.role!=='HOST_REQUESTER')throw new Error('Only the requester can edit visitor information.');await visitorFormPage(main)}
    else if(path==='/'||path==='/dashboard')await dashboardPage(main)
    else if(path==='/visitor-requests')await requestsPage(main)
    else if(path==='/visitor-history'&&user.role==='HOST_REQUESTER')await analyticsPage(main,'Visitor History')
    else if(path==='/visitor-history')await requestsPage(main,'history')
    else if(path==='/visitor-requests/new')await createRequestPage(main)
    else if(/^\/visitor-requests\/[^/]+$/.test(path))await detailPage(main,path.split('/').pop())
    else if(path==='/pending-actions')await pendingPage(main)
    else if(path==='/reports'&&user.role==='HOST_REQUESTER'){history.replaceState({},'','/visitor-history');await analyticsPage(main,'Visitor History')}
    else if(path==='/reports')await analyticsPage(main,user.role==='RECEPTION'?'Security Reports':'Export Control Reports')
    else main.innerHTML=errorState('Page Not Found','The requested page does not exist or is not available for this role.')
  }catch(reason){if(token===viewToken)main.innerHTML=errorState('Unable to Load This Page',reason.message)}
}

document.addEventListener('click',event=>{const link=event.target.closest('a[data-route]');if(link){event.preventDefault();go(link.getAttribute('href'))}const refresh=event.target.closest('[data-render]');if(refresh)render();document.querySelectorAll('details.profile-menu[open],details.mobile-navigation[open]').forEach(item=>{if(!item.contains(event.target))item.removeAttribute('open')})})
document.addEventListener('keydown',event=>{if(event.key==='Escape'){closeModal();hideTooltip();document.querySelectorAll('details.profile-menu[open],details.mobile-navigation[open]').forEach(item=>item.removeAttribute('open'))}})
document.addEventListener('mouseover',event=>{const target=event.target.closest('[data-tooltip]');if(target)showTooltip(target)})
document.addEventListener('mouseout',event=>{if(event.target.closest('[data-tooltip]'))hideTooltip()})
document.addEventListener('focusin',event=>{const target=event.target.closest('[data-tooltip]');if(target)showTooltip(target)})
document.addEventListener('focusout',event=>{if(event.target.closest('[data-tooltip]'))hideTooltip()})
window.addEventListener('scroll',hideTooltip,true)
window.addEventListener('resize',hideTooltip)
window.addEventListener('popstate',render)
render()

}
