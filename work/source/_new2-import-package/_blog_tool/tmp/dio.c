#define _GNU_SOURCE 1 /* O_DIRECT 需要 _GNU_SOURCE 才会暴露 */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <errno.h>
#include <fcntl.h>
#include <unistd.h>

#define BUF_SIZE 4096

int main(void)
{
    unsigned char *buf;
    int fd, ret;

    /* O_DIRECT 要求缓冲区与扇区对齐，用 posix_memalign 分配 4096 对齐内存 */
    ret = posix_memalign((void **)&buf, 4096, BUF_SIZE);
    if (ret) {
        perror("posix_memalign failed");
        exit(1);
    }
    memset(buf, 'c', BUF_SIZE);

    fd = open("direct_io_data", O_RDWR | O_DIRECT | O_CREAT, 0644);
    if (fd < 0) {
        perror("open direct_io_data failed");
        exit(1);
    }

    ret = write(fd, buf, BUF_SIZE);
    if (ret < 0) {
        perror("write aligned failed");
        exit(1);
    }
    printf("aligned write ok: %d bytes\n", ret);

    /* 故意用未对齐的长度 517 再写一次，验证 O_DIRECT 的对齐要求 */
    ret = write(fd, buf, 517);
    if (ret < 0) {
        printf("unaligned write failed as expected: %s\n", strerror(errno));
    } else {
        printf("unaligned write unexpectedly ok: %d bytes\n", ret);
    }

    /* 回读验证数据确实落到了存储上 */
    memset(buf, 0, BUF_SIZE);
    ret = pread(fd, buf, BUF_SIZE, 0);
    if (ret < 0) {
        perror("pread failed");
        exit(1);
    }
    printf("read back ok: %d bytes, first char = %c\n", ret, buf[0]);

    free(buf);
    close(fd);
    return 0;
}
