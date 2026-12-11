document.addEventListener('DOMContentLoaded', function() {

  // Use buttons to toggle between views
  document.querySelector('#inbox').addEventListener('click', () => load_mailbox('inbox'));
  document.querySelector('#sent').addEventListener('click', () => load_mailbox('sent'));
  document.querySelector('#archived').addEventListener('click', () => load_mailbox('archive'));
  document.querySelector('#compose').addEventListener('click', compose_email);

  // Handle compose form submission
  document.querySelector('#compose-form').addEventListener('submit', send_email);

  // By default, load the inbox
  load_mailbox('inbox');
});

function compose_email() {

  // Show compose view and hide other views
  document.querySelector('#emails-view').style.display = 'none';
  document.querySelector('#email-view').style.display = 'none';
  document.querySelector('#compose-view').style.display = 'block';

  // Clear out composition fields
  document.querySelector('#compose-recipients').value = '';
  document.querySelector('#compose-subject').value = '';
  document.querySelector('#compose-body').value = '';
}

function send_email(event) {
  event.preventDefault();

  const recipients = document.querySelector('#compose-recipients').value.trim();
  const subject = document.querySelector('#compose-subject').value.trim();
  const body = document.querySelector('#compose-body').value;

  fetch('/emails', {
    method: 'POST',
    body: JSON.stringify({
      recipients: recipients,
      subject: subject,
      body: body
    })
  })
  .then(response => response.json().then(data => ({ status: response.status, data })))
  .then(({ status, data }) => {
    if (status === 201) {
      load_mailbox('sent');
    } else {
      alert(data.error || 'Could not send email.');
    }
  });
}

function load_mailbox(mailbox) {

  // Show the mailbox and hide other views
  document.querySelector('#emails-view').style.display = 'block';
  document.querySelector('#email-view').style.display = 'none';
  document.querySelector('#compose-view').style.display = 'none';

  // Show the mailbox name
  const emailsView = document.querySelector('#emails-view');
  emailsView.innerHTML = `<h3>${mailbox.charAt(0).toUpperCase() + mailbox.slice(1)}</h3>`;

  fetch(`/emails/${mailbox}`)
  .then(response => response.json())
  .then(emails => {
    if (!Array.isArray(emails) || emails.length === 0) {
      const emptyMsg = document.createElement('p');
      emptyMsg.textContent = 'No emails in this mailbox.';
      emailsView.append(emptyMsg);
      return;
    }

    emails.forEach(email => {
      const emailBox = document.createElement('div');
      emailBox.className = `email-item ${email.read ? 'email-read' : 'email-unread'}`;
      emailBox.style.border = '1px solid #ccc';
      emailBox.style.padding = '10px 14px';
      emailBox.style.marginBottom = '8px';
      emailBox.style.borderRadius = '4px';
      emailBox.style.cursor = 'pointer';
      emailBox.style.backgroundColor = email.read ? '#e9ecef' : '#ffffff';
      emailBox.style.display = 'flex';
      emailBox.style.justifyContent = 'space-between';
      emailBox.style.alignItems = 'center';
      emailBox.style.gap = '12px';

      const leftInfo = document.createElement('div');
      const senderEl = document.createElement('strong');
      senderEl.textContent = email.sender;
      senderEl.style.marginRight = '12px';

      const subjectEl = document.createElement('span');
      subjectEl.textContent = email.subject;

      leftInfo.append(senderEl, subjectEl);

      const timestampEl = document.createElement('span');
      timestampEl.textContent = email.timestamp;
      timestampEl.style.color = '#6c757d';
      timestampEl.style.fontSize = '0.9em';
      timestampEl.style.whiteSpace = 'nowrap';

      emailBox.append(leftInfo, timestampEl);
      emailBox.addEventListener('click', () => view_email(email.id, mailbox));
      emailsView.append(emailBox);
    });
  });
}

function view_email(email_id, currentMailbox) {

  // Show email view and hide other views
  document.querySelector('#emails-view').style.display = 'none';
  document.querySelector('#compose-view').style.display = 'none';
  const emailView = document.querySelector('#email-view');
  emailView.style.display = 'block';
  emailView.innerHTML = '';

  // Mark email as read
  fetch(`/emails/${email_id}`, {
    method: 'PUT',
    body: JSON.stringify({
      read: true
    })
  });

  // Fetch full email details
  fetch(`/emails/${email_id}`)
  .then(response => response.json())
  .then(email => {
    if (email.error) {
      emailView.innerHTML = `<p>${email.error}</p>`;
      return;
    }

    const headerBox = document.createElement('div');
    headerBox.style.marginBottom = '15px';

    const fromLine = document.createElement('div');
    fromLine.innerHTML = `<strong>From:</strong> `;
    fromLine.append(document.createTextNode(email.sender));

    const toLine = document.createElement('div');
    toLine.innerHTML = `<strong>To:</strong> `;
    toLine.append(document.createTextNode(email.recipients.join(', ')));

    const subjectLine = document.createElement('div');
    subjectLine.innerHTML = `<strong>Subject:</strong> `;
    subjectLine.append(document.createTextNode(email.subject));

    const timeLine = document.createElement('div');
    timeLine.innerHTML = `<strong>Timestamp:</strong> `;
    timeLine.append(document.createTextNode(email.timestamp));

    headerBox.append(fromLine, toLine, subjectLine, timeLine);

    const actionsBox = document.createElement('div');
    actionsBox.style.marginBottom = '15px';
    actionsBox.style.display = 'flex';
    actionsBox.style.gap = '8px';

    // Reply button
    const replyBtn = document.createElement('button');
    replyBtn.className = 'btn btn-sm btn-outline-primary';
    replyBtn.textContent = 'Reply';
    replyBtn.addEventListener('click', () => reply_email(email));
    actionsBox.append(replyBtn);

    // Archive / Unarchive button (only for inbox and archive, not sent)
    if (currentMailbox !== 'sent') {
      const archiveBtn = document.createElement('button');
      archiveBtn.className = 'btn btn-sm btn-outline-secondary';
      archiveBtn.textContent = email.archived ? 'Unarchive' : 'Archive';
      archiveBtn.addEventListener('click', () => {
        fetch(`/emails/${email.id}`, {
          method: 'PUT',
          body: JSON.stringify({
            archived: !email.archived
          })
        })
        .then(() => load_mailbox('inbox'));
      });
      actionsBox.append(archiveBtn);
    }

    const divider = document.createElement('hr');

    const bodyEl = document.createElement('p');
    bodyEl.textContent = email.body;
    bodyEl.style.whiteSpace = 'pre-line';

    emailView.append(headerBox, actionsBox, divider, bodyEl);
  });
}

function reply_email(email) {
  compose_email();

  document.querySelector('#compose-recipients').value = email.sender;

  const subject = email.subject.startsWith('Re:')
    ? email.subject
    : `Re: ${email.subject}`;
  document.querySelector('#compose-subject').value = subject;

  document.querySelector('#compose-body').value = `\n\nOn ${email.timestamp} ${email.sender} wrote:\n${email.body}`;
}