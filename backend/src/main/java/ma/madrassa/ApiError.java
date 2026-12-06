package ma.madrassa;

public class ApiError extends RuntimeException {
    final int status;
    public ApiError(int status,String message) { super(message); this.status=status; }
    public static void require(boolean condition,int status,String message) {
        if(!condition) throw new ApiError(status,message);
    }
}
