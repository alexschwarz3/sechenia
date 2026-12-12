#!/bin/bash
# Защита сервера (один раз, от root): пользователь с sudo, SSH только по ключу, ufw 22/80/443,
# fail2ban, автообновления безопасности, Москва, swap 1 ГБ. Повторный запуск ничего не ломает.
set -euo pipefail
U=sech
id "$U" >/dev/null 2>&1 || adduser --disabled-password --gecos "" "$U"
usermod -aG sudo "$U"
install -d -m 700 -o "$U" -g "$U" /home/$U/.ssh
install -m 600 -o "$U" -g "$U" /root/.ssh/authorized_keys /home/$U/.ssh/authorized_keys
# у пользователя нет пароля (вход только по ключу) — sudo без пароля
echo "$U ALL=(ALL) NOPASSWD:ALL" > /etc/sudoers.d/90-$U && chmod 440 /etc/sudoers.d/90-$U && visudo -cf /etc/sudoers.d/90-$U

# SSH: файл с номером 00 читается первым и побеждает (в 50-cloud-init.conf стоит PasswordAuthentication yes)
cat > /etc/ssh/sshd_config.d/00-sechenia.conf <<'C'
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin prohibit-password
PermitEmptyPasswords no
X11Forwarding no
MaxAuthTries 4
C
sshd -t && systemctl reload ssh

apt-get update -q
DEBIAN_FRONTEND=noninteractive apt-get install -yq ufw fail2ban unattended-upgrades sqlite3 unzip curl debian-keyring debian-archive-keyring apt-transport-https gnupg

ufw default deny incoming; ufw default allow outgoing
ufw allow 22/tcp; ufw allow 80/tcp; ufw allow 443/tcp
ufw --force enable

cat > /etc/fail2ban/jail.d/sechenia.conf <<'C'
[sshd]
enabled = true
backend = systemd
maxretry = 5
bantime = 1h
C
systemctl enable --now fail2ban; systemctl restart fail2ban

cat > /etc/apt/apt.conf.d/20auto-upgrades <<'C'
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Unattended-Upgrade "1";
APT::Periodic::AutocleanInterval "7";
C
systemctl enable --now unattended-upgrades

timedatectl set-timezone Europe/Moscow

if ! swapon --show | grep -q /swapfile; then
  fallocate -l 1G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
  grep -q '^/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi
sysctl -w vm.swappiness=10 >/dev/null; echo 'vm.swappiness=10' > /etc/sysctl.d/90-swap.conf

# журналы не разрастаются
mkdir -p /etc/systemd/journald.conf.d
printf '[Journal]\nSystemMaxUse=300M\n' > /etc/systemd/journald.conf.d/size.conf
systemctl restart systemd-journald
echo OK
