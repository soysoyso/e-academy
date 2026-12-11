import {randomBytes,pbkdf2Sync} from 'node:crypto';

const email=process.argv[2]||'admin@pangramon.test';
if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){console.error('로그인 이메일 형식이 맞지 않습니다.');process.exit(1)}
const password=randomBytes(24).toString('base64url');
const salt=randomBytes(16),iterations=100000;
const hash=pbkdf2Sync(password,salt,iterations,32,'sha256');
const sessionSecret=randomBytes(32).toString('base64url');
console.log('이 출력은 한 번만 보관하고 채팅이나 저장소에 올리지 마세요.');
console.log('STAGE_ADMIN_LOGIN_EMAIL='+email);
console.log('로그인 비밀번호='+password);
console.log('STAGE_ADMIN_PASSWORD_HASH='+`${iterations}:${salt.toString('hex')}:${hash.toString('hex')}`);
console.log('STAGE_ADMIN_SESSION_SECRET='+sessionSecret);
